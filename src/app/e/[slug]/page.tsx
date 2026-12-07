import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PublicForm } from "@/components/public-form";
import {
  getPublishedForm,
  getPublishedFormForResume,
  recordPublishedFormView,
} from "@/server/public-form-service";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const published = await getPublishedForm(slug);
  if (!published) return { title: "Form unavailable" };
  return {
    title: `${published.form.title} · ${published.event.title}`,
    description:
      published.event.description ??
      `Register for ${published.event.title} with EventForge.`,
  };
}

export default async function PublicFormPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ resume?: string }>;
}) {
  const [{ slug }, { resume }] = await Promise.all([params, searchParams]);
  const published = resume ? await getPublishedFormForResume(resume) : null;
  const target =
    published?.published.event.slug === slug
      ? published.published
      : await getPublishedForm(slug);
  if (!target) notFound();
  await recordPublishedFormView(target.form.id);
  const initialAnswers =
    published?.published.event.slug === slug ? published.answers : {};

  return (
    <PublicForm
      slug={slug}
      eventTitle={target.event.title}
      eventDescription={target.event.description}
      formTitle={target.form.title}
      schema={target.form.schema}
      initialAnswers={initialAnswers}
      ticketTypes={target.event.ticketTypes}
      sessions={target.event.sessions}
    />
  );
}
