import { MembershipRole } from "@prisma/client";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { errorResponse } from "@/lib/http";
import { canManagePharmacy } from "@/lib/pharmacy-access";
import { prisma } from "@/lib/prisma";

const updateSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    address: z.string().trim().min(5).max(200).optional(),
    city: z.string().trim().min(2).max(80).optional(),
    phone: z.string().trim().min(6).max(20).optional(),
    region: z.string().trim().max(80).nullable().optional(),
    postalCode: z.string().trim().max(20).nullable().optional(),
    isActive: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, { message: "No changes supplied." });

export async function PATCH(
  request: Request,
  context: { params: Promise<{ branchId: string }> },
) {
  const session = await auth();
  if (!session?.user?.id) return errorResponse("Sign in to manage a pharmacy.", 401);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("Request body must be valid JSON.", 400);
  }
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return errorResponse("Branch update is invalid.", 400);

  const { branchId } = await context.params;
  const existing = await prisma.pharmacyBranch.findUnique({
    where: { id: branchId },
    select: { pharmacyId: true },
  });
  if (!existing) return errorResponse("Branch not found.", 404);

  const allowed = await canManagePharmacy(
    session.user.id,
    session.user.role,
    existing.pharmacyId,
    [MembershipRole.OWNER, MembershipRole.MANAGER],
  );
  if (!allowed) return errorResponse("Only an owner or manager can edit branches.", 403);

  const branch = await prisma.pharmacyBranch.update({
    where: { id: branchId },
    data: parsed.data,
    select: {
      id: true,
      name: true,
      city: true,
      address: true,
      phone: true,
      isActive: true,
      pharmacy: { select: { id: true, name: true } },
    },
  });

  await prisma.auditLog.create({
    data: {
      actorId: session.user.id,
      pharmacyId: existing.pharmacyId,
      action: "branch.updated",
      entityType: "PharmacyBranch",
      entityId: branchId,
    },
  });

  return Response.json({ branch });
}
