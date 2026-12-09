import { Queue, Worker } from "bullmq";
import IORedis from "ioredis";
import { prisma } from "@/lib/prisma";

const redisUrl = process.env.REDIS_URL;
if (!redisUrl) throw new Error("REDIS_URL is required to run the reservation expiry worker.");

const connection = new IORedis(redisUrl, { maxRetriesPerRequest: null });
const queue = new Queue("reservation-expiry", { connection });

await queue.upsertJobScheduler(
  "expire-pending-reservations",
  { every: 60_000 },
  {
    name: "expire-pending-reservations",
    data: {},
    opts: { removeOnComplete: 100, removeOnFail: 100 },
  },
);

const worker = new Worker(
  "reservation-expiry",
  async () => {
    const now = new Date();
    const expired = await prisma.reservation.findMany({
      where: { status: "PENDING", expiresAt: { lte: now } },
      select: { id: true, branchId: true, items: { select: { medicineId: true, quantity: true } } },
      take: 100,
      orderBy: { expiresAt: "asc" },
    });

    for (const reservation of expired) {
      await prisma.$transaction(async (tx) => {
        const claimed = await tx.reservation.updateMany({
          where: { id: reservation.id, status: "PENDING", expiresAt: { lte: now } },
          data: { status: "EXPIRED" },
        });
        if (claimed.count !== 1) return;

        for (const item of reservation.items) {
          const inventory = await tx.inventory.findUniqueOrThrow({
            where: {
              branchId_medicineId: {
                branchId: reservation.branchId,
                medicineId: item.medicineId,
              },
            },
            select: { id: true },
          });
          const released = await tx.inventory.updateMany({
            where: { id: inventory.id, quantityReserved: { gte: item.quantity } },
            data: {
              quantityReserved: { decrement: item.quantity },
              quantityAvailable: { increment: item.quantity },
            },
          });
          if (released.count !== 1) {
            throw new Error(`Could not release inventory for expired reservation ${reservation.id}.`);
          }
          await tx.stockMovement.create({
            data: {
              inventoryId: inventory.id,
              branchId: reservation.branchId,
              reservationId: reservation.id,
              type: "RESERVATION_RELEASE",
              quantity: item.quantity,
              note: "Reservation expired.",
            },
          });
        }
      });
    }

    return { expiredCount: expired.length };
  },
  { connection },
);

worker.on("failed", (job, error) => {
  console.error(`Reservation expiry job ${job?.id ?? "unknown"} failed.`, error);
});
console.info("Reservation expiry worker is running.");

async function shutdown() {
  await worker.close();
  await queue.close();
  await connection.quit();
  await prisma.$disconnect();
}

process.once("SIGINT", () => void shutdown());
process.once("SIGTERM", () => void shutdown());
