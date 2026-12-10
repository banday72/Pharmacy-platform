import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { errorResponse, isPrismaUniqueError } from "@/lib/http";
import { enforceRateLimit } from "@/lib/rate-limit";
import { prisma } from "@/lib/prisma";

const applicationSchema = z.object({
  name: z.string().trim().min(2).max(120),
  contactName: z.string().trim().min(2).max(100),
  licenseNumber: z.string().trim().min(3).max(80),
  phone: z.string().trim().min(7).max(30),
  email: z.string().trim().email().max(254),
  password: z
    .string()
    .min(12)
    .max(72)
    .refine(
      (value) => Buffer.byteLength(value, "utf8") <= 72,
      "Password must not exceed 72 UTF-8 bytes.",
    ),
  branchName: z.string().trim().min(2).max(100),
  address: z.string().trim().min(5).max(250),
  city: z.string().trim().min(2).max(100),
  region: z.string().trim().max(100).optional(),
  postalCode: z.string().trim().max(20).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
});

export async function POST(request: Request) {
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
  if (!parsed.success) {
    return errorResponse(
      "Provide pharmacy details, a valid login email, and a password of at least 12 characters.",
      400,
    );
  }

  const values = parsed.data;
  const email = values.email.toLowerCase();

  const existingUser = await prisma.user.findUnique({ where: { email } });
  let passwordHash: string | undefined;
  if (existingUser) {
    if (
      !existingUser.passwordHash ||
      !(await bcrypt.compare(values.password, existingUser.passwordHash))
    ) {
      return errorResponse(
        "An account already exists for this email. Enter its password, or sign in to apply.",
        409,
      );
    }
  } else {
    passwordHash = await bcrypt.hash(values.password, 12);
  }

  const slugBase =
    values.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 60) || "pharmacy";

  try {
    const pharmacy = await prisma.$transaction(async (tx) => {
      const owner = existingUser
        ? existingUser
        : await tx.user.create({
            data: { name: values.contactName, email, passwordHash },
            select: { id: true },
          });
      const created = await tx.pharmacy.create({
        data: {
          name: values.name,
          slug: `${slugBase}-${crypto.randomUUID().slice(0, 8)}`,
          licenseNumber: values.licenseNumber,
          phone: values.phone,
          email,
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
        data: { userId: owner.id, pharmacyId: created.id, role: "OWNER" },
      });
      await tx.auditLog.create({
        data: {
          actorId: owner.id,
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
      return errorResponse("This pharmacy license or email is already registered.", 409);
    }
    if (isPrismaUniqueError(error)) return errorResponse("This pharmacy is already registered.", 409);
    console.error("Pharmacy application failed.", error);
    return errorResponse("Application could not be submitted. Please try again.", 500);
  }
}
