"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { createFormAction } from "@/app/actions/form-actions";

const createFormSchema = z.object({
  title: z.string().trim().min(2, "Use at least two characters.").max(120),
});

type CreateFormValues = z.infer<typeof createFormSchema>;

export function CreateFormForm({ organizationId }: { organizationId: string }) {
  const router = useRouter();
  const form = useForm<CreateFormValues>({
    resolver: zodResolver(createFormSchema),
    defaultValues: { title: "" },
  });
  const mutation = useMutation({
    mutationFn: createFormAction,
    onSuccess(result) {
      if (result.error) {
        form.setError("root", { message: result.error });
        return;
      }
      if (result.data) router.push(`/forms/${result.data.id}/edit`);
    },
    onError() {
      form.setError("root", {
        message: "We couldn't create your form. Please try again.",
      });
    },
  });

  const onSubmit = form.handleSubmit((values) => {
    mutation.mutate({ organizationId, ...values });
  });

  return (
    <form
      onSubmit={onSubmit}
      className="flex flex-col gap-3 sm:flex-row sm:items-start"
    >
      <label className="min-w-0 flex-1">
        <span className="sr-only">Form name</span>
        <input
          {...form.register("title")}
          placeholder="e.g. Product Summit registration"
          className="w-full rounded-xl border bg-[var(--background)] px-4 py-3 text-sm outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/15"
        />
        {form.formState.errors.title && (
          <span className="mt-1 block text-xs text-red-600">
            {form.formState.errors.title.message}
          </span>
        )}
      </label>
      <button
        type="submit"
        disabled={mutation.isPending}
        className="rounded-xl bg-[var(--accent)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
      >
        {mutation.isPending ? "Creating..." : "Create form"}
      </button>
      {form.formState.errors.root && (
        <p role="alert" className="self-center text-sm text-red-600">
          {form.formState.errors.root.message}
        </p>
      )}
    </form>
  );
}
