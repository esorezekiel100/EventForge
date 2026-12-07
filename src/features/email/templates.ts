export type EmailTemplateVariables = {
  name?: string;
  event?: string;
  ticket?: string;
};

export function renderEmailTemplate(
  template: string,
  variables: EmailTemplateVariables,
) {
  return template.replace(/\{\{(name|event|ticket)\}\}/g, (_match, key: keyof EmailTemplateVariables) =>
    variables[key] ?? "",
  );
}
