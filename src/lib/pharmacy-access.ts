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
