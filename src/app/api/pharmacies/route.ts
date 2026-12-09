import { Prisma } from "@prisma/client";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { errorResponse, isPrismaUniqueError } from "@/lib/http";
import { enforceRateLimit } from "@/lib/rate-limit";
import { prisma } from "@/lib/prisma";

const applicationSchema = z.object({
  name: z.string().trim().min(2).max(120),
  licenseNumber: z.string().trim().min(3).max(80),
  phone: z.string().trim().min(7).max(30),
  email: z.string().trim().email().max(254).optional(),
  branchName: z.string().trim().min(2).max(100),
  address: z.string().trim().min(5).max(250),
  city: z.string().trim().min(2).max(100),
  region: z.string().trim().max(100).optional(),
  postalCode: z.string().trim().max(20).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
});

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return errorResponse("Sign in to apply as a pharmacy.", 401);
  const rateLimitResponse = await enforceRateLimit(
    request,
    "pharmacy-application",
    3,
    60 * 60 * 1000,
    "Too many pharmacy applications. Try again later.",
  );
  if (rateLimitResponse) return rateLimitResponse;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("Request body must be valid JSON.", 400);
  }
  const parsed = applicationSchema.safeParse(body);
  if (!parsed.success) return errorResponse("Pharmacy application details are invalid.", 400);

  const values = parsed.data;
  const slugBase =
    values.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 60) || "pharmacy";

  try {
    const pharmacy = await prisma.$transaction(async (tx) => {
      const created = await tx.pharmacy.create({
        data: {
          name: values.name,
          slug: `${slugBase}-${crypto.randomUUID().slice(0, 8)}`,
          licenseNumber: values.licenseNumber,
          phone: values.phone,
          email: values.email?.toLowerCase(),
          branches: {
            create: {
              name: values.branchName,
              address: values.address,
              city: values.city,
              region: values.region,
              postalCode: values.postalCode,
              latitude: values.latitude,
              longitude: values.longitude,
              phone: values.phone,
            },
          },
        },
        include: { branches: { select: { id: true, name: true, city: true } } },
      });
      await tx.membership.create({
        data: {
          userId: session.user.id,
          pharmacyId: created.id,
          role: "OWNER",
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: session.user.id,
          pharmacyId: created.id,
          action: "pharmacy.application.submitted",
          entityType: "Pharmacy",
          entityId: created.id,
        },
      });
      return created;
    });

    return Response.json({ pharmacy }, { status: 201 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return errorResponse("This pharmacy license is already registered.", 409);
    }
    if (isPrismaUniqueError(error)) return errorResponse("This pharmacy is already registered.", 409);
    throw error;
  }
}
