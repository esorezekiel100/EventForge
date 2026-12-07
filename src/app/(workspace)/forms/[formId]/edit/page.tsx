import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FormBuilderWorkspace } from "@/components/form-builder/form-builder-workspace";
import { QueryProvider } from "@/components/query-provider";
import { getFormEditorData } from "@/server/form-service";

export const metadata: Metadata = { title: "Form builder" };

export default async function FormBuilderPage({
  params,
}: {
  params: Promise<{ formId: string }>;
}) {
  const { formId } = await params;
  const form = await getFormEditorData(formId);
  if (!form) notFound();
  return (
    <QueryProvider>
      <FormBuilderWorkspace key={form.id} form={form} />
    </QueryProvider>
  );
}
