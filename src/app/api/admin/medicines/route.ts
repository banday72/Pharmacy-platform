import { Prisma, UserRole } from "@prisma/client";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { errorResponse } from "@/lib/http";
import { prisma } from "@/lib/prisma";

const prescriptionClasses = ["OTC", "PHARMACY_ONLY", "PRESCRIPTION_ONLY"] as const;

const createSchema = z.object({
  brandName: z.string().trim().min(1).max(120),
  genericName: z.string().trim().min(1).max(120),
  strength: z.string().trim().min(1).max(60),
  dosageForm: z.string().trim().min(1).max(60),
  manufacturer: z.string().trim().max(120).optional(),
  packaging: z.string().trim().max(120).optional(),
  prescriptionClass: z.enum(prescriptionClasses),
  isVerified: z.boolean().optional(),
});

export async function GET(request: Request) {
  const session = await auth();
  if (session?.user?.role !== UserRole.SUPER_ADMIN) {
    return errorResponse("Super administrator access is required.", 403);
  }

  const term = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  const medicines = await prisma.medicine.findMany({
    where: term
      ? {
          OR: [
            { brandName: { contains: term, mode: Prisma.QueryMode.insensitive } },
            { genericName: { contains: term, mode: Prisma.QueryMode.insensitive } },
          ],
        }
      : undefined,
    orderBy: [{ isVerified: "asc" }, { brandName: "asc" }],
    take: 200,
    select: {
      id: true,
      brandName: true,
      genericName: true,
      strength: true,
      dosageForm: true,
      manufacturer: true,
      packaging: true,
      prescriptionClass: true,
      isVerified: true,
      isActive: true,
      createdAt: true,
      _count: { select: { inventory: true } },
    },
  });

  return Response.json({ medicines });
}

export async function POST(request: Request) {
  const session = await auth();
  if (session?.user?.role !== UserRole.SUPER_ADMIN) {
    return errorResponse("Super administrator access is required.", 403);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("Request body must be valid JSON.", 400);
  }
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse("Provide brand name, generic name, strength, dosage form and class.", 400);
  }

  const values = parsed.data;
  const medicine = await prisma.medicine.create({
    data: {
      brandName: values.brandName,
      genericName: values.genericName,
      strength: values.strength,
      dosageForm: values.dosageForm,
      manufacturer: values.manufacturer,
      packaging: values.packaging,
      prescriptionClass: values.prescriptionClass,
      isVerified: values.isVerified ?? true,
      isActive: true,
    },
    select: {
      id: true,
      brandName: true,
      genericName: true,
      strength: true,
      dosageForm: true,
      manufacturer: true,
      packaging: true,
      prescriptionClass: true,
      isVerified: true,
      isActive: true,
      createdAt: true,
      _count: { select: { inventory: true } },
    },
  });

  await prisma.auditLog.create({
    data: {
      actorId: session.user.id,
      action: "medicine.created",
      entityType: "Medicine",
      entityId: medicine.id,
      metadata: { brandName: medicine.brandName, strength: medicine.strength },
    },
  });

  return Response.json({ medicine }, { status: 201 });
}
