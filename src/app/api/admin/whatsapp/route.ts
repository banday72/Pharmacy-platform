import { UserRole } from "@prisma/client";
import { auth } from "@/lib/auth";
import { errorResponse } from "@/lib/http";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const session = await auth();
  if (session?.user?.role !== UserRole.SUPER_ADMIN) {
    return errorResponse("Super administrator access is required.", 403);
  }

  const { searchParams } = new URL(request.url);
  const state = searchParams.get("state") ?? "HANDOFF_REQUIRED";

  const conversations = await prisma.whatsAppConversation.findMany({
    where: state === "all" ? {} : { state },
    orderBy: { lastMessageAt: "desc" },
    take: 50,
    select: {
      id: true,
      waId: true,
      state: true,
      lastMessageAt: true,
      customer: { select: { name: true, email: true } },
      messages: {
        orderBy: { createdAt: "desc" },
        take: 20,
        select: {
          id: true,
          direction: true,
          messageType: true,
          body: true,
          mediaId: true,
          status: true,
          createdAt: true,
        },
      },
    },
  });

  return Response.json({ conversations });
}
