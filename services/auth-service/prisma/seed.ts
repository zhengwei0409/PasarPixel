import { PrismaClient } from "@pasarpixel/auth-client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const roleNames = ["ADMIN", "SELLER", "BUYER"];

  for (const name of roleNames) {
    await prisma.role.upsert({
      where: { name },
      update: {},
      create: { name },
    });
  }

  console.log("Seeded roles: ADMIN, SELLER, BUYER");

  const email = process.env.ADMIN_EMAIL?.trim();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password?.trim()) {
    console.log("Skipping admin creation: set both ADMIN_EMAIL and ADMIN_PASSWORD.");
    return;
  }

  // A public signup may already own this address. Never promote it or reset its password.
  const existing = await prisma.user.findUnique({
    where: { email },
    select: { roles: { where: { role: { name: "ADMIN" } }, select: { roleId: true } } },
  });
  if (existing) {
    if (!existing.roles.length) {
      console.warn("Skipping admin creation: ADMIN_EMAIL belongs to a non-admin account.");
    }
    return;
  }

  const passwordHash = await bcrypt.hash(password, 10);
  await prisma.user.create({
    data: {
      email,
      passwordHash,
      roles: { create: { role: { connect: { name: "ADMIN" } } } },
    },
  });
  console.log("Created admin account.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
