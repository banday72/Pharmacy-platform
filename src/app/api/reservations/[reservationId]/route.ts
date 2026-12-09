import { z } from "zod";
import { auth } from "@/lib/auth";
import { errorResponse } from "@/lib/http";
import { prisma } from "@/lib/prisma";

const cancellationSchema = z.object({ status: z.literal("CANCELLED") });

export async function PATCH(
  request: Request,
  context: { params: Promise<{ reservationId: string }> },
) {
  const session = await auth();
  if (!session?.user?.id) return errorResponse("Sign in to manage reservations.", 401);
  if (session.user.role !== "CUSTOMER") return errorResponse("Only customers can cancel their reservations.", 403);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("Request body must be valid JSON.", 400);
  }
  if (!cancellationSchema.safeParse(body).success) {
    return errorResponse("Reservation action is invalid.", 400);
  }
  const { reservationId } = await context.params;

  try {
    const updated = await prisma.$transaction(async (tx) => {
      const reservation = await tx.reservation.findFirst({
        where: {
          id: reservationId,
          customerId: session.user.id,
          status: "PENDING",
          expiresAt: { gt: new Date() },
        },
        select: {
          id: true,
          branchId: true,
          pharmacyId: true,
          items: { select: { medicineId: true, quantity: true } },
        },
      });
      if (!reservation) throw new Error("RESERVATION_NOT_CANCELLABLE");
      const cancelled = await tx.reservation.updateMany({
        where: {
          id: reservationId,
          customerId: session.user.id,
          status: "PENDING",
          expiresAt: { gt: new Date() },
        },
        data: { status: "CANCELLED" },
      });
      if (cancelled.count !== 1) throw new Error("RESERVATION_NOT_CANCELLABLE");

      for (const item of reservation.items) {
        const inventory = await tx.inventory.findUniqueOrThrow({
          where: {
            branchId_medicineId: {
              branchId: reservation.branchId,
              medicineId: item.medicineId,
            },
          },
          select: { id: true },
        });
        const released = await tx.inventory.updateMany({
          where: { id: inventory.id, quantityReserved: { gte: item.quantity } },
          data: {
            quantityReserved: { decrement: item.quantity },
            quantityAvailable: { increment: item.quantity },
          },
        });
        if (released.count !== 1) throw new Error("INVENTORY_HOLD_MISSING");
        await tx.stockMovement.create({
          data: {
            inventoryId: inventory.id,
            branchId: reservation.branchId,
            actorId: session.user.id,
            reservationId,
            type: "RESERVATION_RELEASE",
            quantity: item.quantity,
          },
        });
      }

      await tx.auditLog.create({
        data: {
          actorId: session.user.id,
          pharmacyId: reservation.pharmacyId,
          action: "reservation.cancelled",
          entityType: "Reservation",
          entityId: reservationId,
        },
      });
      return tx.reservation.findUniqueOrThrow({
        where: { id: reservationId },
        select: { id: true, status: true, updatedAt: true },
      });
    });
    return Response.json({ reservation: updated });
  } catch (error) {
    if (error instanceof Error && error.message === "RESERVATION_NOT_CANCELLABLE") {
      return errorResponse("This reservation cannot be cancelled.", 409);
    }
    if (error instanceof Error && error.message === "INVENTORY_HOLD_MISSING") {
      return errorResponse("The reservation stock hold could not be reconciled.", 409);
    }
    throw error;
  }
}
