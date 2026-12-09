import { prisma } from "../src/lib/prisma";

async function main() {
  const email = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
  if (!email) throw new Error("Set SUPER_ADMIN_EMAIL to the existing account email to promote.");

  const result = await prisma.user.updateMany({
    where: { email },
    data: { role: "SUPER_ADMIN" },
  });
  if (result.count !== 1) throw new Error("No matching user account was found.");
  console.info(`Promoted ${email} to super administrator.`);
}

main()
  .catch((error: unknown) => {
    console.error("Could not promote the super administrator account.", error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
