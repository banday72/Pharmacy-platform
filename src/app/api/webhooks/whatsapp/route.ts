import { createHmac, timingSafeEqual } from "node:crypto";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { errorResponse } from "@/lib/http";
import { prisma } from "@/lib/prisma";

const incomingMessageSchema = z.object({
  id: z.string().min(1),
  from: z.string().regex(/^\d{6,20}$/),
  timestamp: z.string().optional(),
  type: z.string(),
  text: z.object({ body: z.string().max(4096) }).optional(),
  image: z.object({ id: z.string().min(1), caption: z.string().max(4096).optional() }).optional(),
}).passthrough();

const webhookSchema = z.object({
  object: z.string(),
  entry: z.array(
    z.object({
      changes: z.array(
        z.object({
          value: z.object({
            messages: z.array(incomingMessageSchema).optional(),
          }).passthrough(),
        }).passthrough(),
      ),
    }).passthrough(),
  ),
}).passthrough();

export async function GET(request: Request) {
  const url = new URL(request.url);
  const mode = url.searchParams.get("hub.mode");
  const token = url.searchParams.get("hub.verify_token");
  const challenge = url.searchParams.get("hub.challenge");
  const verifyToken = process.env.WHATSAPP_VERIFY_TOKEN;

  if (!verifyToken || mode !== "subscribe" || !token || !challenge || !constantTimeEqual(token, verifyToken)) {
    return errorResponse("Webhook verification failed.", 403);
  }
  return new Response(challenge, { status: 200, headers: { "Content-Type": "text/plain" } });
}

export async function POST(request: Request) {
  const appSecret = process.env.META_APP_SECRET;
  const signature = request.headers.get("x-hub-signature-256");
  if (!appSecret || !signature) return errorResponse("Webhook signature is required.", 401);

  const rawBody = await request.text();
  const expected = `sha256=${createHmac("sha256", appSecret).update(rawBody).digest("hex")}`;
  if (!constantTimeEqual(signature, expected)) return errorResponse("Webhook signature is invalid.", 401);

  let json: unknown;
  try {
    json = JSON.parse(rawBody);
  } catch {
    return errorResponse("Webhook body must be valid JSON.", 400);
  }
  const parsed = webhookSchema.safeParse(json);
  if (!parsed.success || parsed.data.object !== "whatsapp_business_account") {
    return errorResponse("Webhook payload is invalid.", 400);
  }

  for (const entry of parsed.data.entry) {
    for (const change of entry.changes) {
      for (const message of change.value.messages ?? []) {
        await handleIncomingMessage(message);
      }
    }
  }
  return Response.json({ received: true });
}

async function handleIncomingMessage(message: z.infer<typeof incomingMessageSchema>) {
  const event = await prisma.$transaction(async (tx) => {
    const customer = await tx.user.findUnique({
      where: { phone: message.from },
      select: { id: true },
    });
    const payload = JSON.parse(JSON.stringify(message)) as Prisma.InputJsonValue;
    const webhookEvent = await tx.webhookEvent.upsert({
      where: { provider_eventId: { provider: "whatsapp", eventId: message.id } },
      create: { provider: "whatsapp", eventId: message.id, payload },
      update: { payload },
    });

    const conversation = await tx.whatsAppConversation.upsert({
      where: { waId: message.from },
      create: {
        waId: message.from,
        customerId: customer?.id,
        lastMessageAt: new Date(),
      },
      update: {
        ...(customer ? { customerId: customer.id } : {}),
        lastMessageAt: new Date(),
      },
    });
    const mediaId = message.type === "image" ? message.image?.id : undefined;
    const body = message.type === "text" ? message.text?.body : message.image?.caption;
    const incoming = await tx.whatsAppMessage.upsert({
      where: { providerId: message.id },
      create: {
        conversationId: conversation.id,
        userId: customer?.id,
        providerId: message.id,
        direction: "INCOMING",
        messageType: message.type,
        body,
        mediaId,
      },
      update: {},
    });

    return { webhookEvent, conversation, incoming, isProcessed: webhookEvent.processedAt !== null };
  });
  if (event.isProcessed) return;

  const messageText = message.type === "text" ? message.text?.body?.trim() : undefined;
  const reply = message.type === "image"
    ? {
        text: "Thanks, I received the medicine photo. A pharmacist needs to verify the exact product and strength; similar packaging can contain different medicines. Please type the visible name or wait for a pharmacist to follow up.",
        handoff: true,
      }
    : await createTextReply(messageText ?? "");

  const handoff = message.type === "image" || reply.handoff;
  if (handoff) {
    await prisma.whatsAppConversation.update({
      where: { id: event.conversation.id },
      data: { state: "HANDOFF_REQUIRED" },
    });
  }

  const sentMessageId = await sendWhatsAppText(message.from, reply.text);
  await prisma.$transaction([
    prisma.whatsAppMessage.create({
      data: {
        conversationId: event.conversation.id,
        userId: event.conversation.customerId,
        providerId: sentMessageId,
        direction: "OUTGOING",
        messageType: "text",
        body: reply.text,
        status: "SENT",
      },
    }),
    prisma.webhookEvent.update({
      where: { id: event.webhookEvent.id },
      data: { processedAt: new Date() },
    }),
    prisma.whatsAppMessage.update({
      where: { id: event.incoming.id },
      data: { status: "PROCESSED" },
    }),
  ]);
}

async function createTextReply(query: string) {
  if (query.length < 2) {
    return {
      text: "Please send the medicine name and, if you know it, the strength. I can check verified catalogue matches; a pharmacist must confirm availability and any prescription requirements.",
      handoff: false,
    };
  }

  const medicines = await prisma.medicine.findMany({
    where: {
      isActive: true,
      isVerified: true,
      OR: [
        { brandName: { contains: query, mode: "insensitive" } },
        { genericName: { contains: query, mode: "insensitive" } },
        { ingredients: { some: { name: { contains: query, mode: "insensitive" } } } },
      ],
    },
    take: 3,
    orderBy: [{ brandName: "asc" }],
    select: {
      brandName: true,
      genericName: true,
      strength: true,
      dosageForm: true,
      inventory: {
        where: {
          quantityAvailable: { gt: 0 },
          lastVerifiedAt: { gte: new Date(Date.now() - 30 * 60 * 1000) },
          branch: { isActive: true, pharmacy: { status: "APPROVED" } },
        },
        take: 3,
        select: {
          price: true,
          currency: true,
          branch: { select: { name: true, city: true } },
        },
      },
    },
  });

  if (!medicines.length) {
    return {
      text: "I couldn't confidently match that name in the verified catalogue. Please check the spelling and send the exact strength, or ask a pharmacist to review it. I won't suggest a substitute.",
      handoff: true,
    };
  }

  const lines = medicines.map((medicine) => {
    const product = `${medicine.brandName} (${medicine.genericName}), ${medicine.strength}, ${medicine.dosageForm}`;
    if (!medicine.inventory.length) return `${product}: no recently verified stock listing.`;
    const listings = medicine.inventory.map(({ price, currency, branch }) =>
      `${branch.name}, ${branch.city} (${new Intl.NumberFormat("en-IN", { style: "currency", currency }).format(Number(price))})`,
    );
    return `${product}: ${listings.join("; ")}.`;
  });

  return {
    text: `${lines.join("\n")}\n\nPlease confirm the exact strength and form with the pharmacy before travelling. Stock can change; reservations require pharmacy confirmation. This is not medical advice.`,
    handoff: medicines.length > 1,
  };
}

async function sendWhatsAppText(to: string, text: string) {
  const token = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const version = process.env.WHATSAPP_API_VERSION;
  if (!token || !phoneNumberId || !version) {
    throw new Error("WhatsApp Cloud API credentials and version are required to send replies.");
  }

  const response = await fetch(`https://graph.facebook.com/${version}/${phoneNumberId}/messages`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to,
      type: "text",
      text: { body: text },
    }),
  });
  if (!response.ok) {
    const details = await response.text();
    throw new Error(`WhatsApp Cloud API request failed with status ${response.status}: ${details.slice(0, 500)}`);
  }
  const responseBody: unknown = await response.json();
  const parsed = z.object({ messages: z.array(z.object({ id: z.string().min(1) })) }).safeParse(responseBody);
  if (!parsed.success) throw new Error("WhatsApp Cloud API returned an invalid message response.");
  return parsed.data.messages[0]?.id ?? `outgoing-${crypto.randomUUID()}`;
}

function constantTimeEqual(left: string, right: string) {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer);
}
