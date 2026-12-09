import { UserRole } from "@prisma/client";
import { auth } from "@/lib/auth";
import { errorResponse } from "@/lib/http";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await auth();
  if (session?.user?.role !== UserRole.SUPER_ADMIN) {
    return errorResponse("Super administrator access is required.", 403);
  }

  const pharmacies = await prisma.pharmacy.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      branches: { select: { id: true, name: true, city: true, isActive: true } },
      _count: { select: { memberships: true, reservations: true } },
    },
  });
  return Response.json({ pharmacies });
}
