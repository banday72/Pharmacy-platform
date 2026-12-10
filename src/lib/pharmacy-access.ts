import { MembershipRole, type UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";

const pharmacyRoles: MembershipRole[] = [
  MembershipRole.OWNER,
  MembershipRole.MANAGER,
  MembershipRole.STAFF,
];

export async function canAccessBranch(
  userId: string,
  role: UserRole,
  branchId: string,
  allowedRoles: MembershipRole[] = pharmacyRoles,
) {
  if (role === "SUPER_ADMIN") return true;

  const membership = await prisma.membership.findFirst({
    where: {
      userId,
      isActive: true,
      role: { in: allowedRoles },
      OR: [
        { branches: { none: {} } },
        { branches: { some: { branchId } } },
      ],
      pharmacy: { branches: { some: { id: branchId } }, status: "APPROVED" },
    },
    select: { id: true },
  });
  return Boolean(membership);
}

export async function canManagePharmacy(
  userId: string,
  role: UserRole,
  pharmacyId: string,
  allowedRoles: MembershipRole[] = [MembershipRole.OWNER, MembershipRole.MANAGER],
) {
  if (role === "SUPER_ADMIN") return true;

  const membership = await prisma.membership.findFirst({
    where: {
      userId,
      pharmacyId,
      isActive: true,
      role: { in: allowedRoles },
      pharmacy: { status: "APPROVED" },
    },
    select: { id: true },
  });
  return Boolean(membership);
}
