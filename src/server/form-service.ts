import "server-only";
import { randomUUID } from "node:crypto";
import { FormStatus, Prisma } from "@prisma/client";
import { z } from "zod";
import { auth } from "@/auth";
import { hasPermission } from "@/lib/authorization";
import { prisma } from "@/lib/prisma";
import {
  createInitialFormDefinition,
  formDefinitionSchema,
  type FormDefinition,
} from "@/features/forms/schema";
import { requireOrganizationPermission } from "@/server/organization-service";

const createFormInputSchema = z.object({
  organizationId: z.string().cuid(),
  title: z.string().trim().min(2).max(120),
});

function toJson(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

function toEventSlug(title: string) {
  const base =
    title
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 40) || "event";
  return `${base}-${randomUUID().slice(0, 8)}`;
}

async function getAuthorizedForm(
  formId: string,
  permission: "events:read" | "events:write",
) {
  const form = await prisma.form.findFirst({
    where: { id: formId, deletedAt: null, event: { deletedAt: null } },
    select: {
      id: true,
      title: true,
      status: true,
      event: { select: { id: true, organizationId: true, deletedAt: true } },
      versions: {
        where: { publishedAt: null },
        orderBy: { version: "desc" },
        take: 1,
        select: { id: true, version: true, schema: true },
      },
      publishedVersion: { select: { id: true, version: true, schema: true } },
    },
  });
  if (!form || form.event.deletedAt) return null;

  const access = await requireOrganizationPermission(
    form.event.organizationId,
    permission,
  );
  return {
    ...form,
    canEdit: hasPermission(access.membership.role, "events:write"),
  };
}

async function writeFieldRows(
  transaction: Prisma.TransactionClient,
  versionId: string,
  schema: FormDefinition,
) {
  await transaction.field.deleteMany({ where: { formVersionId: versionId } });
  if (schema.fields.length === 0) return;

  await transaction.field.createMany({
    data: schema.fields.map((field, position) => ({
      formVersionId: versionId,
      key: field.id,
      type: field.type,
      label: field.label,
      position,
      config: toJson({
        description: field.description,
        placeholder: field.placeholder,
        required: field.required,
        options: field.options,
        step: field.step,
        condition: field.condition,
      }),
    })),
  });
}

export async function createForm(input: unknown) {
  const parsed = createFormInputSchema.parse(input);
  const session = await auth();
  if (!session?.user?.id) throw new Error("You must be signed in.");
  await requireOrganizationPermission(parsed.organizationId, "events:write");

  const schema = createInitialFormDefinition(parsed.title);
  return prisma.$transaction(async (transaction) => {
    const event = await transaction.event.create({
      data: {
        organizationId: parsed.organizationId,
        createdById: session.user.id,
        title: parsed.title,
        slug: toEventSlug(parsed.title),
      },
    });

    return transaction.form.create({
      data: {
        eventId: event.id,
        title: parsed.title,
        status: FormStatus.DRAFT,
        versions: {
          create: {
            version: 1,
            schema: toJson(schema),
            theme: toJson(schema.theme),
          },
        },
      },
      select: { id: true },
    });
  });
}

export async function createFormWithSchema(input: unknown) {
  const parsed = z
    .object({
      organizationId: z.string().cuid(),
      title: z.string().trim().min(2).max(120),
      schema: formDefinitionSchema,
    })
    .parse(input);
  const session = await auth();
  if (!session?.user?.id) throw new Error("You must be signed in.");
  await requireOrganizationPermission(parsed.organizationId, "events:write");

  return prisma.$transaction(async (transaction) => {
    const event = await transaction.event.create({
      data: {
        organizationId: parsed.organizationId,
        createdById: session.user.id,
        title: parsed.title,
        slug: toEventSlug(parsed.title),
      },
    });
    const form = await transaction.form.create({
      data: {
        eventId: event.id,
        title: parsed.title,
        status: FormStatus.DRAFT,
        versions: {
          create: {
            version: 1,
            schema: toJson(parsed.schema),
            theme: toJson(parsed.schema.theme),
          },
        },
      },
      select: { id: true },
    });
    return form;
  });
}

export async function listForms(organizationId: string) {
  await requireOrganizationPermission(organizationId, "events:read");
  return prisma.form.findMany({
    where: {
      deletedAt: null,
      event: { organizationId, deletedAt: null },
    },
    include: {
      event: { select: { title: true, startsAt: true } },
      publishedVersion: { select: { version: true } },
    },
    orderBy: { updatedAt: "desc" },
  });
}

export async function getFormEditorData(formId: string) {
  const form = await getAuthorizedForm(formId, "events:read");
  if (!form) return null;
  const draft = form.versions[0];
  if (!draft) throw new Error("This form does not have a draft version.");

  return {
    id: form.id,
    title: form.title,
    status: form.status,
    canEdit: form.canEdit,
    draftVersion: draft.version,
    publishedVersion: form.publishedVersion?.version ?? null,
    schema: formDefinitionSchema.parse(draft.schema),
  };
}

export async function saveFormDraft(input: {
  formId: string;
  schema: FormDefinition;
}) {
  const parsedSchema = formDefinitionSchema.parse(input.schema);
  const form = await getAuthorizedForm(input.formId, "events:write");
  if (!form) throw new Error("Form not found.");
  const draft = form.versions[0];
  if (!draft) throw new Error("This form does not have an editable draft.");

  await prisma.$transaction(
    async (transaction) => {
      const currentDraft = await transaction.formVersion.findFirst({
        where: {
          id: draft.id,
          formId: form.id,
          publishedAt: null,
        },
      });
      if (!currentDraft)
        throw new Error("The draft changed. Reload the builder.");

      await transaction.formVersion.update({
        where: { id: currentDraft.id },
        data: {
          schema: toJson(parsedSchema),
          theme: toJson(parsedSchema.theme),
        },
      });
      await transaction.form.update({
        where: { id: form.id },
        data: { title: parsedSchema.title },
      });
      await writeFieldRows(transaction, currentDraft.id, parsedSchema);
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );

  return { savedAt: new Date().toISOString(), version: draft.version };
}

export async function publishForm(formId: string) {
  const form = await getAuthorizedForm(formId, "events:write");
  if (!form) throw new Error("Form not found.");
  const draft = form.versions[0];
  if (!draft) throw new Error("This form does not have an editable draft.");

  const schema = formDefinitionSchema.parse(draft.schema);
  if (!schema.fields.some((field) => field.type !== "section_header")) {
    throw new Error("Add at least one question before publishing.");
  }

  const publishedAt = new Date();
  const nextVersion = draft.version + 1;
  await prisma.$transaction(
    async (transaction) => {
      const currentDraft = await transaction.formVersion.findFirst({
        where: {
          id: draft.id,
          formId: form.id,
          publishedAt: null,
        },
      });
      if (!currentDraft)
        throw new Error("The draft changed. Reload the builder.");

      await transaction.formVersion.update({
        where: { id: currentDraft.id },
        data: { publishedAt },
      });
      await transaction.form.update({
        where: { id: form.id },
        data: {
          status: FormStatus.PUBLISHED,
          publishedVersionId: currentDraft.id,
        },
      });

      const newDraft = await transaction.formVersion.create({
        data: {
          formId: form.id,
          version: nextVersion,
          schema: toJson(schema),
          theme: toJson(schema.theme),
        },
        select: { id: true },
      });
      await writeFieldRows(transaction, newDraft.id, schema);
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );

  return { publishedVersion: draft.version, draftVersion: nextVersion };
}

export async function deleteForm(formId: string) {
  const form = await getAuthorizedForm(formId, "events:write");
  if (!form) throw new Error("Form not found.");

  const deletedAt = new Date();
  await prisma.$transaction([
    prisma.form.update({
      where: { id: form.id },
      data: { deletedAt },
    }),
    prisma.event.update({
      where: { id: form.event.id },
      data: { deletedAt },
    }),
  ]);
  return { id: form.id };
}
