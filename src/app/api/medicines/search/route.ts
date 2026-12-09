import { Prisma } from "@prisma/client";
import { z } from "zod";
import { errorResponse } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { enforceRateLimit } from "@/lib/rate-limit";

const querySchema = z.string().trim().min(2).max(100);
const freshnessWindowMs = 30 * 60 * 1000;

export async function GET(request: Request) {
  const rateLimitResponse = await enforceRateLimit(
    request,
    "medicine-search",
    60,
    60 * 1000,
    "Too many searches. Please try again shortly.",
  );
  if (rateLimitResponse) return rateLimitResponse;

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
        { identifiers: { some: { value: term } } },
      ],
    },
    take: 12,
    orderBy: [{ brandName: "asc" }],
    select: {
      id: true,
      brandName: true,
      genericName: true,
      strength: true,
      dosageForm: true,
      manufacturer: true,
      packaging: true,
      imageUrl: true,
      prescriptionClass: true,
      ingredients: { select: { name: true, strength: true } },
      inventory: {
        where: {
          quantityAvailable: { gt: 0 },
          branch: {
            isActive: true,
            pharmacy: { status: "APPROVED" },
          },
        },
        select: {
          id: true,
          quantityAvailable: true,
          price: true,
          currency: true,
          lastVerifiedAt: true,
          branch: {
            select: {
              id: true,
              name: true,
              address: true,
              city: true,
              latitude: true,
              longitude: true,
              phone: true,
              pharmacy: { select: { id: true, name: true } },
            },
          },
        },
      },
    },
  });

  const now = Date.now();
  return Response.json({
    results: medicines.map((medicine) => ({
      ...medicine,
      pharmacies: medicine.inventory.map(({ lastVerifiedAt, ...listing }) => {
        const verified =
          lastVerifiedAt !== null && now - lastVerifiedAt.getTime() <= freshnessWindowMs;
        return {
          ...listing,
          availability: verified ? "VERIFIED" : "STALE",
          lastVerifiedAt,
        };
      }),
    })),
  });
}
