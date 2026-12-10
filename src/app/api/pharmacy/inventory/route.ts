import { MembershipRole, Prisma } from "@prisma/client";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { errorResponse } from "@/lib/http";
import { canAccessBranch } from "@/lib/pharmacy-access";
import { prisma } from "@/lib/prisma";

const inventorySchema = z.object({
  branchId: z.string().min(1).max(64),
  medicineId: z.string().min(1).max(64),
  quantityOnHand: z.number().int().min(0).max(1_000_000),
  price: z.number().finite().min(0).max(10_000_000),
});

const staffRoles = [MembershipRole.OWNER, MembershipRole.MANAGER, MembershipRole.STAFF];

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return errorResponse("Sign in to manage inventory.", 401);

  const branchId = new URL(request.url).searchParams.get("branchId");
  if (!branchId) return errorResponse("Select a pharmacy branch.", 400);

  if (!(await canAccessBranch(session.user.id, session.user.role, branchId, staffRoles))) {
    return errorResponse("You do not have access to this pharmacy branch.", 403);
  }

  const inventory = await prisma.inventory.findMany({
    where: { branchId },
    orderBy: { medicine: { brandName: "asc" } },
    select: {
      id: true,
      quantityOnHand: true,
      quantityReserved: true,
      quantityAvailable: true,
      price: true,
      currency: true,
      lastVerifiedAt: true,
      medicine: {
        select: {
          id: true,
          brandName: true,
          genericName: true,
          strength: true,
          dosageForm: true,
          prescriptionClass: true,
        },
      },
    },
  });

  return Response.json({ inventory });
}

export async function PUT(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return errorResponse("Sign in to manage inventory.", 401);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("Request body must be valid JSON.", 400);
  }
  const parsed = inventorySchema.safeParse(body);
  if (!parsed.success) return errorResponse("Inventory details are invalid.", 400);

  const { branchId, medicineId, quantityOnHand, price } = parsed.data;
  if (
    !(await canAccessBranch(
      session.user.id,
      session.user.role,
      branchId,
      [MembershipRole.OWNER, MembershipRole.MANAGER, MembershipRole.STAFF],
    ))
  ) {
    return errorResponse("You do not have access to this pharmacy branch.", 403);
  }

  try {
  const result = await prisma.$transaction(async (tx) => {
    const branch = await tx.pharmacyBranch.findFirst({
      where: { id: branchId, isActive: true, pharmacy: { status: "APPROVED" } },
      select: { pharmacyId: true },
    });
    const medicine = await tx.medicine.findFirst({
      where: { id: medicineId, isActive: true, isVerified: true },
      select: { id: true },
    });
    if (!branch || !medicine) return null;

    const currentRows = await tx.$queryRaw<
      { id: string; quantityOnHand: number; quantityReserved: number }[]
    >(Prisma.sql`
      SELECT "id", "quantityOnHand", "quantityReserved"
      FROM "Inventory"
      WHERE "branchId" = ${branchId} AND "medicineId" = ${medicineId}
      FOR UPDATE
    `);
    const current = currentRows[0];
    if (current && quantityOnHand < current.quantityReserved) {
      throw new Error("QUANTITY_BELOW_RESERVED");
    }

    const inventory = current
      ? await tx.inventory.update({
          where: { id: current.id },
          data: {
            quantityOnHand,
            quantityAvailable: quantityOnHand - current.quantityReserved,
            price: new Prisma.Decimal(price),
            lastVerifiedAt: new Date(),
          },
        })
      : await tx.inventory.create({
          data: {
            branchId,
            medicineId,
            quantityOnHand,
            quantityAvailable: quantityOnHand,
            price: new Prisma.Decimal(price),
            lastVerifiedAt: new Date(),
          },
        });

    const delta = quantityOnHand - (current?.quantityOnHand ?? 0);
    if (delta !== 0) {
      await tx.stockMovement.create({
        data: {
          inventoryId: inventory.id,
          branchId,
          actorId: session.user.id,
          type: delta > 0 ? "RESTOCK" : "ADJUSTMENT",
          quantity: delta,
        },
      });
    }
    await tx.auditLog.create({
      data: {
        actorId: session.user.id,
        pharmacyId: branch.pharmacyId,
        action: "inventory.upsert",
        entityType: "Inventory",
        entityId: inventory.id,
        metadata: { branchId, medicineId, quantityOnHand, price },
      },
    });
    return inventory;
  });

  if (!result) return errorResponse("The branch or verified catalog medicine was not found.", 404);
  return Response.json({ inventory: result });
  } catch (error) {
    if (error instanceof Error && error.message === "QUANTITY_BELOW_RESERVED") {
      return errorResponse("Quantity on hand cannot be lower than the quantity already reserved.", 409);
    }
    throw error;
  }
}
