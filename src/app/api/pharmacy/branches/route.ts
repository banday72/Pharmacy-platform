import { MembershipRole, UserRole } from "@prisma/client";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { errorResponse } from "@/lib/http";
import { canManagePharmacy } from "@/lib/pharmacy-access";
import { prisma } from "@/lib/prisma";

type BranchView = {
  id: string;
  name: string;
  city: string;
  address: string;
  phone: string;
  isActive: boolean;
  role: string;
  pharmacy: { id: string; name: string };
};

const newBranchSchema = z.object({
  pharmacyId: z.string().trim().min(1),
  name: z.string().trim().min(2).max(120),
  address: z.string().trim().min(5).max(200),
  city: z.string().trim().min(2).max(80),
  phone: z.string().trim().min(6).max(20),
  region: z.string().trim().max(80).optional(),
  postalCode: z.string().trim().max(20).optional(),
});

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return errorResponse("Sign in to manage a pharmacy.", 401);

  if (session.user.role === UserRole.SUPER_ADMIN) {
    const branches = await prisma.pharmacyBranch.findMany({
      where: { pharmacy: { status: "APPROVED" } },
      orderBy: [{ pharmacy: { name: "asc" } }, { name: "asc" }],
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
          branch: { select: { id: true, name: true, city: true, address: true, phone: true, isActive: true } },
        },
      },
      pharmacy: {
        select: {
          id: true,
          name: true,
          branches: {
            select: { id: true, name: true, city: true, address: true, phone: true, isActive: true },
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
        phone: branch.phone,
        isActive: branch.isActive,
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

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return errorResponse("Sign in to manage a pharmacy.", 401);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("Request body must be valid JSON.", 400);
  }
  const parsed = newBranchSchema.safeParse(body);
  if (!parsed.success) return errorResponse("Branch details are invalid.", 400);

  const allowed = await canManagePharmacy(
    session.user.id,
    session.user.role,
    parsed.data.pharmacyId,
    [MembershipRole.OWNER, MembershipRole.MANAGER],
  );
  if (!allowed) return errorResponse("Only an owner or manager can add branches.", 403);

  const branch = await prisma.pharmacyBranch.create({
    data: {
      pharmacyId: parsed.data.pharmacyId,
      name: parsed.data.name,
      address: parsed.data.address,
      city: parsed.data.city,
      phone: parsed.data.phone,
      region: parsed.data.region,
      postalCode: parsed.data.postalCode,
    },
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
      pharmacyId: parsed.data.pharmacyId,
      action: "branch.created",
      entityType: "PharmacyBranch",
      entityId: branch.id,
    },
  });

  return Response.json({ branch }, { status: 201 });
}
