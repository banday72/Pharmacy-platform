import { Prisma, UserRole } from "@prisma/client";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { errorResponse } from "@/lib/http";
import { notifyPharmacyMembers } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { enforceRateLimit } from "@/lib/rate-limit";

const reservationSchema = z.object({
  branchId: z.string().min(1).max(64),
  items: z
    .array(z.object({ medicineId: z.string().min(1).max(64), quantity: z.number().int().min(1).max(50) }))
    .min(1)
    .max(20)
    .refine((items) => new Set(items.map((item) => item.medicineId)).size === items.length),
  notes: z.string().trim().max(500).optional(),
});

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return errorResponse("Sign in to view reservations.", 401);

  const reservations = await prisma.reservation.findMany({
    where:
      session.user.role === UserRole.SUPER_ADMIN
        ? {}
        : { customerId: session.user.id },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: {
      pharmacy: { select: { name: true } },
      branch: { select: { name: true, city: true } },
      items: {
        select: {
          quantity: true,
          unitPrice: true,
          medicine: { select: { brandName: true, genericName: true, strength: true, dosageForm: true } },
        },
      },
    },
  });
  return Response.json({ reservations });
}

export async function POST(request: Request) {
  const rateLimitResponse = await enforceRateLimit(
    request,
    "reservation-create",
    10,
    60 * 1000,
    "Too many reservation requests. Please try again shortly.",
  );
  if (rateLimitResponse) return rateLimitResponse;

  const session = await auth();
  if (!session?.user?.id) return errorResponse("Sign in to request a reservation.", 401);
  if (session.user.role !== UserRole.CUSTOMER) return errorResponse("Only customer accounts can request reservations.", 403);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("Request body must be valid JSON.", 400);
  }

  const parsed = reservationSchema.safeParse(body);
  if (!parsed.success) return errorResponse("Reservation details are invalid.", 400);
  const { branchId, items, notes } = parsed.data;

  try {
    const reservation = await prisma.$transaction(
      async (tx) => {
        const branch = await tx.pharmacyBranch.findFirst({
          where: {
            id: branchId,
            isActive: true,
            pharmacy: { status: "APPROVED" },
          },
          select: { id: true, pharmacyId: true },
        });
        if (!branch) throw new Error("BRANCH_UNAVAILABLE");

        const verifiedCutoff = new Date(Date.now() - 30 * 60 * 1000);
        const itemData: { medicineId: string; quantity: number; unitPrice: Prisma.Decimal }[] = [];

        for (const item of items) {
          const inventory = await tx.inventory.findUnique({
            where: { branchId_medicineId: { branchId, medicineId: item.medicineId } },
            select: { id: true, price: true },
          });
          if (!inventory) throw new Error("STOCK_UNAVAILABLE");

          const hold = await tx.inventory.updateMany({
            where: {
              id: inventory.id,
              quantityAvailable: { gte: item.quantity },
              lastVerifiedAt: { gte: verifiedCutoff },
            },
            data: {
              quantityAvailable: { decrement: item.quantity },
              quantityReserved: { increment: item.quantity },
            },
          });
          if (hold.count !== 1) throw new Error("STOCK_UNAVAILABLE");
          itemData.push({ ...item, unitPrice: inventory.price });
        }

        const created = await tx.reservation.create({
          data: {
            customerId: session.user.id,
            pharmacyId: branch.pharmacyId,
            branchId,
            notes,
            expiresAt: new Date(Date.now() + 15 * 60 * 1000),
            items: { create: itemData },
          },
          include: { items: { select: { medicineId: true, quantity: true } } },
        });

        for (const item of itemData) {
          const inventory = await tx.inventory.findUniqueOrThrow({
            where: { branchId_medicineId: { branchId, medicineId: item.medicineId } },
            select: { id: true },
          });
          await tx.stockMovement.create({
            data: {
              inventoryId: inventory.id,
              branchId,
              actorId: session.user.id,
              reservationId: created.id,
              type: "RESERVATION_HOLD",
              quantity: item.quantity,
            },
          });
        }

        return created;
      },
    );

    await notifyPharmacyMembers(reservation.pharmacyId, {
      title: "New reservation request",
      body: "A customer requested a medicine hold at your branch. Confirm or reject it from your dashboard.",
    }).catch(() => {});

    return Response.json({ reservation }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "BRANCH_UNAVAILABLE") {
      return errorResponse("This pharmacy branch is not accepting reservations.", 404);
    }
    if (error instanceof Error && error.message === "STOCK_UNAVAILABLE") {
      return errorResponse("One or more items are unavailable or their stock has not been verified recently.", 409);
    }
    throw error;
  }
}
