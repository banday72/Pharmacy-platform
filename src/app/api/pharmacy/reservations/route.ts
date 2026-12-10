import { UserRole } from "@prisma/client";
import { auth } from "@/lib/auth";
import { errorResponse } from "@/lib/http";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return errorResponse("Sign in to view pharmacy reservations.", 401);

  const where =
    session.user.role === UserRole.SUPER_ADMIN
      ? {}
      : await accessibleReservationsWhere(session.user.id);
  if (where === null) return Response.json({ reservations: [] });

  const reservations = await prisma.reservation.findMany({
    where,
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    take: 100,
    include: {
      customer: { select: { name: true } },
      branch: { select: { name: true, city: true } },
      items: {
        select: {
          quantity: true,
          unitPrice: true,
          medicine: {
            select: {
              brandName: true,
              genericName: true,
              strength: true,
              dosageForm: true,
              prescriptionClass: true,
            },
          },
        },
      },
    },
  });
  return Response.json({ reservations });
}

async function accessibleReservationsWhere(userId: string) {
  const memberships = await prisma.membership.findMany({
    where: {
      userId,
      isActive: true,
      pharmacy: { status: "APPROVED" },
    },
    select: {
      branches: { select: { branchId: true } },
      pharmacy: { select: { branches: { select: { id: true } } } },
    },
  });

  const branchIds = new Set<string>();
  for (const membership of memberships) {
    const assigned = membership.branches.map(({ branchId }) => branchId);
    const allowed = assigned.length
      ? assigned
      : membership.pharmacy.branches.map(({ id }) => id);
    for (const branchId of allowed) branchIds.add(branchId);
  }
  if (branchIds.size === 0) return null;
  return { branchId: { in: [...branchIds] } };
}
