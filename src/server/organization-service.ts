import "server-only";
import { MembershipRole, Prisma } from "@prisma/client";
import { cache } from "react";
import { z } from "zod";
import { auth } from "@/auth";
import {
  hasPermission,
  type OrganizationPermission,
} from "@/lib/authorization";
import { prisma } from "@/lib/prisma";

const organizationInput = z.object({
  name: z.string().trim().min(2).max(80),
});

const memberInput = z.object({
  organizationId: z.string().cuid(),
  email: z.string().trim().email(),
  role: z.nativeEnum(MembershipRole).refine((role) => role !== "OWNER", {
    message: "An additional owner must be promoted by an existing owner.",
  }),
});

const updateMemberInput = z.object({
  organizationId: z.string().cuid(),
  membershipId: z.string().cuid(),
  role: z.nativeEnum(MembershipRole),
});

export async function requireOrganizationPermission(
  organizationId: string,
  permission: OrganizationPermission,
) {
  const session = await auth();
  if (!session?.user?.id) throw new Error("You must be signed in.");

  const membership = await prisma.membership.findUnique({
    where: {
      userId_organizationId: { userId: session.user.id, organizationId },
    },
    select: {
      id: true,
      role: true,
      organization: { select: { deletedAt: true } },
    },
  });
  if (!membership || membership.organization.deletedAt) {
    throw new Error("You are not a member of this organization.");
  }
  if (!hasPermission(membership.role, permission)) {
    throw new Error("You do not have permission to perform this action.");
  }
  return { userId: session.user.id, membership };
}

export const listOrganizationsForUser = cache(async (userId: string) => {
  return prisma.membership.findMany({
    where: { userId, organization: { deletedAt: null } },
    include: {
      organization: {
        include: {
          _count: {
            select: {
              events: { where: { deletedAt: null } },
              memberships: true,
            },
          },
        },
      },
    },
    orderBy: { createdAt: "asc" },
  });
});

export async function createOrganization(input: unknown) {
  const parsed = organizationInput.parse(input);
  const session = await auth();
  if (!session?.user?.id) throw new Error("You must be signed in.");

  const baseSlug =
    parsed.name
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 42) || "organization";

  return prisma.$transaction(async (transaction) => {
    let slug = baseSlug;
    for (
      let suffix = 1;
      await transaction.organization.findUnique({ where: { slug } });
      suffix += 1
    ) {
      slug = `${baseSlug}-${suffix}`;
    }

    return transaction.organization.create({
      data: {
        name: parsed.name,
        slug,
        memberships: {
          create: { userId: session.user.id, role: MembershipRole.OWNER },
        },
      },
    });
  });
}

export async function listOrganizationMembers(organizationId: string) {
  await requireOrganizationPermission(organizationId, "team:manage");
  return prisma.membership.findMany({
    where: { organizationId },
    include: {
      user: { select: { id: true, name: true, email: true, image: true } },
    },
    orderBy: [{ role: "asc" }, { createdAt: "asc" }],
  });
}

export async function addOrganizationMember(input: unknown) {
  const parsed = memberInput.parse(input);
  await requireOrganizationPermission(parsed.organizationId, "team:manage");

  const user = await prisma.user.findFirst({
    where: { email: parsed.email.toLowerCase(), deletedAt: null },
    select: { id: true },
  });
  if (!user) throw new Error("No active EventForge account uses that email.");

  try {
    return await prisma.membership.create({
      data: {
        organizationId: parsed.organizationId,
        userId: user.id,
        role: parsed.role,
      },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new Error("That person is already a member of this organization.");
    }
    throw error;
  }
}

export async function updateOrganizationMember(input: unknown) {
  const parsed = updateMemberInput.parse(input);
  await requireOrganizationPermission(parsed.organizationId, "team:manage");

  return prisma.$transaction(
    async (transaction) => {
      const target = await transaction.membership.findFirst({
        where: {
          id: parsed.membershipId,
          organizationId: parsed.organizationId,
        },
      });
      if (!target) throw new Error("Team member not found.");

      if (target.role === MembershipRole.OWNER && parsed.role !== "OWNER") {
        const ownerCount = await transaction.membership.count({
          where: {
            organizationId: parsed.organizationId,
            role: MembershipRole.OWNER,
          },
        });
        if (ownerCount <= 1)
          throw new Error("An organization must keep at least one owner.");
      }

      return transaction.membership.update({
        where: { id: target.id },
        data: { role: parsed.role },
      });
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}

export async function removeOrganizationMember(
  organizationId: string,
  membershipId: string,
) {
  const { userId } = await requireOrganizationPermission(
    organizationId,
    "team:manage",
  );
  const target = await prisma.membership.findFirst({
    where: { id: membershipId, organizationId },
  });
  if (!target) throw new Error("Team member not found.");
  if (target.userId === userId)
    throw new Error("You cannot remove your own membership.");

  await prisma.$transaction(
    async (transaction) => {
      const currentTarget = await transaction.membership.findFirst({
        where: { id: target.id, organizationId },
      });
      if (!currentTarget) throw new Error("Team member not found.");
      if (currentTarget.role === MembershipRole.OWNER) {
        const ownerCount = await transaction.membership.count({
          where: { organizationId, role: MembershipRole.OWNER },
        });
        if (ownerCount <= 1) {
          throw new Error("An organization must keep at least one owner.");
        }
      }
      await transaction.membership.delete({ where: { id: currentTarget.id } });
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}
