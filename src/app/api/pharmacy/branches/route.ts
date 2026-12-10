import { UserRole } from "@prisma/client";
import { auth } from "@/lib/auth";
import { errorResponse } from "@/lib/http";
import { prisma } from "@/lib/prisma";

type BranchView = {
  id: string;
  name: string;
  city: string;
  address: string;
  role: string;
  pharmacy: { id: string; name: string };
};

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return errorResponse("Sign in to manage a pharmacy.", 401);

  if (session.user.role === UserRole.SUPER_ADMIN) {
    const branches = await prisma.pharmacyBranch.findMany({
      where: { isActive: true, pharmacy: { status: "APPROVED" } },
      orderBy: [{ pharmacy: { name: "asc" } }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        city: true,
        address: true,
        pharmacy: { select: { id: true, name: true } },
      },
    });
    const views: BranchView[] = branches.map((branch) => ({ ...branch, role: "SUPER_ADMIN" }));
    return Response.json({ branches: views, pending: [] });
  }

  const memberships = await prisma.membership.findMany({
    where: {
      userId: session.user.id,
      isActive: true,
      pharmacy: { status: "APPROVED" },
    },
    select: {
      role: true,
      branches: {
        select: {
          branch: { select: { id: true, name: true, city: true, address: true, isActive: true } },
        },
      },
      pharmacy: {
        select: {
          id: true,
          name: true,
          branches: {
            where: { isActive: true },
            select: { id: true, name: true, city: true, address: true },
          },
        },
      },
    },
  });

  const seen = new Set<string>();
  const views: BranchView[] = [];
  for (const membership of memberships) {
    const assigned = membership.branches.map(({ branch }) => branch).filter((branch) => branch.isActive);
    const allowed = assigned.length ? assigned : membership.pharmacy.branches;
    for (const branch of allowed) {
      if (seen.has(branch.id)) continue;
      seen.add(branch.id);
      views.push({
        id: branch.id,
        name: branch.name,
        city: branch.city,
        address: branch.address,
        role: membership.role,
        pharmacy: { id: membership.pharmacy.id, name: membership.pharmacy.name },
      });
    }
  }

  const pendingMemberships = await prisma.membership.findMany({
    where: {
      userId: session.user.id,
      isActive: true,
      pharmacy: { status: { in: ["PENDING", "REJECTED", "SUSPENDED"] } },
    },
    select: { pharmacy: { select: { id: true, name: true, status: true } } },
  });
  const pending = pendingMemberships.map(({ pharmacy }) => pharmacy);

  return Response.json({ branches: views, pending });
}