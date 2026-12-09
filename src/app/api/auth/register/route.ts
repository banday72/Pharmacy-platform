import bcrypt from "bcryptjs";
import { z } from "zod";
import { errorResponse, isPrismaUniqueError } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { enforceRateLimit } from "@/lib/rate-limit";

const registrationSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254),
  password: z.string().min(12).max(72).refine(
    (password) => Buffer.byteLength(password, "utf8") <= 72,
    "Password must not exceed 72 UTF-8 bytes.",
  ),
});

export async function POST(request: Request) {
  const rateLimitResponse = await enforceRateLimit(
    request,
    "registration",
    5,
    60 * 60 * 1000,
    "Too many account registration attempts. Try again later.",
  );
  if (rateLimitResponse) return rateLimitResponse;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("Request body must be valid JSON.", 400);
  }

  const parsed = registrationSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse("Provide a name, valid email, and password of at least 12 characters.", 400);
  }

  try {
    const user = await prisma.user.create({
      data: {
        name: parsed.data.name,
        email: parsed.data.email.toLowerCase(),
        passwordHash: await bcrypt.hash(parsed.data.password, 12),
      },
      select: { id: true, name: true, email: true, createdAt: true },
    });
    return Response.json({ user }, { status: 201 });
  } catch (error) {
    if (isPrismaUniqueError(error)) return errorResponse("An account already exists for that email.", 409);
    console.error("Customer registration failed.", error);
    return errorResponse("Account creation is temporarily unavailable. Check the production database configuration.", 503);
  }
}
