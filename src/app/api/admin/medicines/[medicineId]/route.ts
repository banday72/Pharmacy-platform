import { UserRole } from "@prisma/client";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { errorResponse } from "@/lib/http";
import { prisma } from "@/lib/prisma";

const updateSchema = z
  .object({
    isVerified: z.boolean().optional(),
    isActive: z.boolean().optional(),
    brandName: z.string().trim().min(1).max(120).optional(),
    genericName: z.string().trim().min(1).max(120).optional(),
    strength: z.string().trim().min(1).max(60).optional(),
    dosageForm: z.string().trim().min(1).max(60).optional(),
    manufacturer: z.string().trim().max(120).optional(),
    packaging: z.string().trim().max(120).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, "Provide at least one field to update.");

export async function PATCH(
  request: Request,
  context: { params: Promise<{ medicineId: string }> },
) {
  const session = await auth();
  if (session?.user?.role !== UserRole.SUPER_ADMIN) {
    return errorResponse("Super administrator access is required.", 403);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("Request body must be valid JSON.", 400);
  }
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return errorResponse("Medicine update is invalid.", 400);

  const { medicineId } = await context.params;
  const existing = await prisma.medicine.findUnique({ where: { id: medicineId }, select: { id: true } });
  if (!existing) return errorResponse("Medicine not found.", 404);

  const medicine = await prisma.medicine.update({
    where: { id: medicineId },
    data: parsed.data,
    select: {
      id: true,
      brandName: true,
      genericName: true,
      strength: true,
      dosageForm: true,
      manufacturer: true,
      packaging: true,
      prescriptionClass: true,
      isVerified: true,
      isActive: true,
      createdAt: true,
      _count: { select: { inventory: true } },
    },
  });

  await prisma.auditLog.create({
    data: {
      actorId: session.user.id,
      action: "medicine.updated",
      entityType: "Medicine",
      entityId: medicine.id,
      metadata: parsed.data,
    },
  });

  return Response.json({ medicine });
}
