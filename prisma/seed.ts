import { PrismaClient, EventStatus, MembershipRole } from "@prisma/client";
import { loadEnvConfig } from "@next/env";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  loadEnvConfig(process.cwd());
  const { env } = await import("../src/lib/env");
  if (!env.SEED_USER_PASSWORD) {
    throw new Error("Set SEED_USER_PASSWORD in .env before seeding demo data.");
  }
  const passwordHash = await bcrypt.hash(env.SEED_USER_PASSWORD, 12);
  const user = await prisma.user.upsert({
    where: { email: env.SEED_USER_EMAIL.toLowerCase() },
    update: { passwordHash, deletedAt: null },
    create: {
      name: "Alex Morgan",
      email: env.SEED_USER_EMAIL.toLowerCase(),
      passwordHash,
    },
  });

  const organization = await prisma.organization.upsert({
    where: { slug: "northstar-events" },
    update: { deletedAt: null },
    create: {
      name: "Northstar Events",
      slug: "northstar-events",
    },
  });

  await prisma.membership.upsert({
    where: {
      userId_organizationId: {
        userId: user.id,
        organizationId: organization.id,
      },
    },
    update: { role: MembershipRole.OWNER },
    create: {
      userId: user.id,
      organizationId: organization.id,
      role: MembershipRole.OWNER,
    },
  });

  const event = await prisma.event.upsert({
    where: {
      organizationId_slug: {
        organizationId: organization.id,
        slug: "product-summit-2027",
      },
    },
    update: { deletedAt: null },
    create: {
      organizationId: organization.id,
      createdById: user.id,
      title: "Northstar Product Summit",
      slug: "product-summit-2027",
      description: "A day for the people building what comes next.",
      timezone: "America/New_York",
      startsAt: new Date("2027-05-20T13:00:00.000Z"),
      endsAt: new Date("2027-05-20T22:00:00.000Z"),
      venue: "Pier 27, San Francisco",
      status: EventStatus.DRAFT,
    },
  });

  const ticket = await prisma.ticketType.findFirst({
    where: { eventId: event.id, name: "Early bird" },
  });
  if (!ticket) {
    await prisma.ticketType.create({
      data: {
        eventId: event.id,
        name: "Early bird",
        description: "General admission at the early-bird rate.",
        price: 89,
        currency: "USD",
        capacity: 250,
        sortOrder: 0,
      },
    });
  }

  console.info(`Seeded ${env.SEED_USER_EMAIL} in ${organization.name}.`);
}

main()
  .catch((error: unknown) => {
    console.error("Database seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
