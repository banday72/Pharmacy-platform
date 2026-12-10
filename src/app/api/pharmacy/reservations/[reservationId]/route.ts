import { MembershipRole } from "@prisma/client";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { errorResponse } from "@/lib/http";
import { notifyUsers } from "@/lib/notifications";
import { canAccessBranch } from "@/lib/pharmacy-access";
import { prisma } from "@/lib/prisma";

const decisionSchema = z.object({
  decision: z.enum(["ACCEPTED", "REJECTED", "COLLECTED"]),
  prescriptionVerified: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ reservationId: string }> },
) {
  const session = await auth();
  if (!session?.user?.id) return errorResponse("Sign in to manage reservations.", 401);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("Request body must be valid JSON.", 400);
  }
  const parsed = decisionSchema.safeParse(body);
  if (!parsed.success) return errorResponse("Reservation decision is invalid.", 400);

  const { reservationId } = await context.params;
  const existing = await prisma.reservation.findUnique({
    where: { id: reservationId },
    select: {
      branchId: true,
      pharmacyId: true,
      items: {
        select: {
          medicineId: true,
          quantity: true,
          medicine: { select: { prescriptionClass: true } },
        },
      },
    },
  });
  if (!existing) return errorResponse("Reservation not found.", 404);
  if (
    !(await canAccessBranch(
      session.user.id,
      session.user.role,
      existing.branchId,
      [MembershipRole.OWNER, MembershipRole.MANAGER, MembershipRole.STAFF],
    ))
  ) {
    return errorResponse("You do not have access to this pharmacy branch.", 403);
  }

  if (parsed.data.decision === "COLLECTED") {
    const collected = await prisma.reservation.updateMany({
      where: { id: reservationId, status: "ACCEPTED" },
      data: { status: "COLLECTED" },
    });
    if (collected.count !== 1) {
      return errorResponse("Only an accepted reservation can be marked as collected.", 409);
    }
    await prisma.auditLog.create({
      data: {
        actorId: session.user.id,
        pharmacyId: existing.pharmacyId,
        action: "reservation.collected",
        entityType: "Reservation",
        entityId: reservationId,
      },
    });
    const reservation = await prisma.reservation.findUniqueOrThrow({
      where: { id: reservationId },
      include: { items: true },
    });
    await notifyUsers([reservation.customerId], {
      title: "Reservation collected",
      body: "The pharmacy marked your reservation as collected. Thank you for using MediLink.",
    }).catch(() => {});
    return Response.json({ reservation });
  }

  if (
    parsed.data.decision === "ACCEPTED" &&
    existing.items.some((item) => item.medicine.prescriptionClass === "PRESCRIPTION_ONLY") &&
    parsed.data.prescriptionVerified !== true
  ) {
    return errorResponse("A pharmacist must verify the required prescription before accepting this reservation.", 400);
  }

  try {
    const reservation = await prisma.$transaction(
      async (tx) => {
        const claimed = await tx.reservation.updateMany({
          where: {
            id: reservationId,
            status: "PENDING",
            expiresAt: { gt: new Date() },
          },
          data: {
            status: parsed.data.decision,
            ...(parsed.data.prescriptionVerified === true
              ? { prescriptionVerifiedAt: new Date() }
              : {}),
          },
        });
        if (claimed.count !== 1) throw new Error("RESERVATION_NOT_PENDING");

        const reservationData = await tx.reservation.findUniqueOrThrow({
          where: { id: reservationId },
          include: { items: true },
        });

        for (const item of reservationData.items) {
          const inventory = await tx.inventory.findUniqueOrThrow({
            where: {
              branchId_medicineId: {
                branchId: existing.branchId,
                medicineId: item.medicineId,
              },
            },
            select: { id: true },
          });
          if (parsed.data.decision === "ACCEPTED") {
            const fulfilled = await tx.inventory.updateMany({
              where: {
                id: inventory.id,
                quantityReserved: { gte: item.quantity },
                quantityOnHand: { gte: item.quantity },
              },
              data: {
                quantityOnHand: { decrement: item.quantity },
                quantityReserved: { decrement: item.quantity },
              },
            });
            if (fulfilled.count !== 1) throw new Error("INVENTORY_HOLD_MISSING");
          } else {
            const released = await tx.inventory.updateMany({
              where: { id: inventory.id, quantityReserved: { gte: item.quantity } },
              data: {
                quantityReserved: { decrement: item.quantity },
                quantityAvailable: { increment: item.quantity },
              },
            });
            if (released.count !== 1) throw new Error("INVENTORY_HOLD_MISSING");
          }
          await tx.stockMovement.create({
            data: {
              inventoryId: inventory.id,
              branchId: existing.branchId,
              actorId: session.user.id,
              reservationId,
              type:
                parsed.data.decision === "ACCEPTED"
                  ? "RESERVATION_FULFILLMENT"
                  : "RESERVATION_RELEASE",
              quantity: item.quantity,
            },
          });
        }

        await tx.auditLog.create({
          data: {
            actorId: session.user.id,
            pharmacyId: reservationData.pharmacyId,
            action: `reservation.${parsed.data.decision.toLowerCase()}`,
            entityType: "Reservation",
            entityId: reservationId,
          },
        });
        return reservationData;
      },
    );
    await notifyUsers([reservation.customerId], {
      title: `Reservation ${parsed.data.decision.toLowerCase()}`,
      body:
        parsed.data.decision === "ACCEPTED"
          ? "Your reservation was accepted. Please collect it from the pharmacy."
          : "Your reservation was rejected. Contact the pharmacy if you need help.",
    }).catch(() => {});
    return Response.json({ reservation });
  } catch (error) {
    if (error instanceof Error && error.message === "RESERVATION_NOT_PENDING") {
      return errorResponse("This reservation is no longer pending or has expired.", 409);
    }
    if (error instanceof Error && error.message === "INVENTORY_HOLD_MISSING") {
      return errorResponse("The reservation stock hold could not be reconciled.", 409);
    }
    throw error;
  }
}
