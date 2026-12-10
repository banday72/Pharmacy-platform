import { Prisma, UserRole } from "@prisma/client";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { errorResponse } from "@/lib/http";
import { prisma } from "@/lib/prisma";

const querySchema = z.string().trim().min(2).max(100);

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return errorResponse("Sign in to manage inventory.", 401);

  if (session.user.role !== UserRole.SUPER_ADMIN) {
    const membership = await prisma.membership.findFirst({
      where: { userId: session.user.id, isActive: true, pharmacy: { status: "APPROVED" } },
      select: { id: true },
    });
    if (!membership) return errorResponse("Pharmacy staff access is required.", 403);
  }

  const query = querySchema.safeParse(new URL(request.url).searchParams.get("q") ?? "");
  if (!query.success) return errorResponse("Search text must be between 2 and 100 characters.", 400);

  const term = query.data;
  const medicines = await prisma.medicine.findMany({
    where: {
      isActive: true,
      isVerified: true,
      OR: [
        { brandName: { contains: term, mode: Prisma.QueryMode.insensitive } },
        { genericName: { contains: term, mode: Prisma.QueryMode.insensitive } },
        { ingredients: { some: { name: { contains: term, mode: Prisma.QueryMode.insensitive } } } },
      ],
    },
    take: 10,
    orderBy: { brandName: "asc" },
    select: {
      id: true,
      brandName: true,
      genericName: true,
      strength: true,
      dosageForm: true,
      manufacturer: true,
      prescriptionClass: true,
    },
  });

  return Response.json({ medicines });
}
