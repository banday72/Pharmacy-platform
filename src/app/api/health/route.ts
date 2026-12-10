import { connection } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  await connection();
  const time = new Date().toISOString();
  try {
    await prisma.$queryRaw`SELECT 1`;
    return Response.json({ status: "ok", database: "ok", time });
  } catch {
    return Response.json({ status: "error", database: "unavailable", time }, { status: 503 });
  }
}
