import { UserRole } from "@prisma/client";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { errorResponse } from "@/lib/http";
import { notifyPharmacyMembers } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";

const statusSchema = z.object({ status: z.enum(["APPROVED", "REJECTED", "SUSPENDED"]) });

export async function PATCH(
  request: Request,
  context: { params: Promise<{ pharmacyId: string }> },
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
  const parsed = statusSchema.safeParse(body);
  if (!parsed.success) return errorResponse("Pharmacy status is invalid.", 400);
  const { pharmacyId } = await context.params;

  const updated = await prisma.$transaction(async (tx) => {
    const pharmacy = await tx.pharmacy.updateMany({
      where: { id: pharmacyId, status: { not: "SUSPENDED" } },
      data: { status: parsed.data.status },
    });
    if (pharmacy.count !== 1) return false;
    await tx.auditLog.create({
      data: {
        actorId: session.user.id,
        pharmacyId,
        action: `pharmacy.${parsed.data.status.toLowerCase()}`,
        entityType: "Pharmacy",
        entityId: pharmacyId,
      },
    });
    return true;
  });
  if (!updated) return errorResponse("Pharmacy not found or cannot be updated.", 404);

  await notifyPharmacyMembers(pharmacyId, {
    title: `Pharmacy ${parsed.data.status.toLowerCase()}`,
    body: `An administrator updated your pharmacy status to ${parsed.data.status.toLowerCase()}.`,
  }).catch(() => {});

  return Response.json({ id: pharmacyId, status: parsed.data.status });
}
