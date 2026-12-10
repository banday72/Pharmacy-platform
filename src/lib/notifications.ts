import { prisma } from "@/lib/prisma";

type NotificationInput = { title: string; body: string };

export async function notifyUsers(userIds: string[], input: NotificationInput) {
  const unique = [...new Set(userIds.filter(Boolean))];
  if (!unique.length) return;
  await prisma.notification.createMany({
    data: unique.map((userId) => ({ userId, title: input.title, body: input.body })),
  });
}

export async function notifyPharmacyMembers(pharmacyId: string, input: NotificationInput) {
  const memberships = await prisma.membership.findMany({
    where: { pharmacyId, isActive: true },
    select: { userId: true },
  });
  await notifyUsers(
    memberships.map((membership) => membership.userId),
    input,
  );
}
