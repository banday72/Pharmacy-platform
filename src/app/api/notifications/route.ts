import { z } from "zod";
import { auth } from "@/lib/auth";
import { errorResponse } from "@/lib/http";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return errorResponse("Sign in to view notifications.", 401);

  const [notifications, unread] = await Promise.all([
    prisma.notification.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: { id: true, title: true, body: true, readAt: true, createdAt: true },
    }),
    prisma.notification.count({ where: { userId: session.user.id, readAt: null } }),
  ]);

  return Response.json({ notifications, unread });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return errorResponse("Sign in to update notifications.", 401);

  const body = await request.json().catch(() => ({}));
  const parsed = z.object({ id: z.string().min(1).optional() }).safeParse(body);
  const id = parsed.success ? parsed.data.id : undefined;

  const result = await prisma.notification.updateMany({
    where: { userId: session.user.id, readAt: null, ...(id ? { id } : {}) },
    data: { readAt: new Date() },
  });

  return Response.json({ updated: result.count });
}
