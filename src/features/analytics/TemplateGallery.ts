import { createInitialFormDefinition, type FormDefinition, type FormFieldType } from "@/features/forms/schema";

export type FormTemplate = {
  id: string;
  name: string;
  description: string;
  category: string;
  create: (title: string) => FormDefinition;
};

function field(
  id: string,
  type: FormFieldType,
  label: string,
  required = false,
  options: string[] = [],
) {
  return {
    id,
    type,
    label,
    description: "",
    placeholder: "",
    required,
    options,
    step: 0,
  };
}

export const FORM_TEMPLATES: FormTemplate[] = [
  {
    id: "conference",
    name: "Conference",
    description: "Sessions, dietary needs, and attendee details.",
    category: "Business",
    create: (title) => ({
      ...createInitialFormDefinition(title),
      fields: [
        field("name", "short_text", "Full name", true),
        field("email", "email", "Email address", true),
        field("company", "short_text", "Company"),
        field("sessions", "session_picker", "Choose your sessions", false, ["Keynote", "Workshop"]),
        field("dietary", "dropdown", "Dietary preference", false, ["None", "Vegetarian", "Vegan", "Gluten-free"]),
      ],
      steps: ["Attendee", "Sessions"],
    }),
  },
  {
    id: "wedding",
    name: "Wedding RSVP",
    description: "Guest attendance, meals, and song requests.",
    category: "Social",
    create: (title) => ({
      ...createInitialFormDefinition(title),
      fields: [
        field("guest_name", "short_text", "Guest name", true),
        field("attendance", "radio", "Will you attend?", true, ["Joyfully accepts", "Regretfully declines"]),
        field("meal", "dropdown", "Meal preference", false, ["Standard", "Vegetarian", "Vegan"]),
        field("song", "short_text", "Request a song"),
      ],
    }),
  },
  {
    id: "workshop",
    name: "Workshop",
    description: "Experience level and workshop selection.",
    category: "Learning",
    create: (title) => ({
      ...createInitialFormDefinition(title),
      fields: [
        field("name", "short_text", "Your name", true),
        field("email", "email", "Email", true),
        field("level", "dropdown", "Experience level", true, ["Beginner", "Intermediate", "Advanced"]),
        field("session", "session_picker", "Workshop session", true),
      ],
    }),
  },
  {
    id: "webinar",
    name: "Webinar",
    description: "A fast registration for online events.",
    category: "Online",
    create: (title) => ({
      ...createInitialFormDefinition(title),
      fields: [
        field("name", "short_text", "Name", true),
        field("email", "email", "Email", true),
        field("company", "short_text", "Company"),
        field("updates", "checkbox", "Keep me informed", false, ["Send me future webinar updates"]),
      ],
    }),
  },
  {
    id: "fundraiser",
    name: "Fundraiser",
    description: "Supporter details and donation interest.",
    category: "Community",
    create: (title) => ({
      ...createInitialFormDefinition(title),
      fields: [
        field("name", "short_text", "Supporter name", true),
        field("email", "email", "Email", true),
        field("ticket", "ticket_selector", "Donation level", true, ["$25", "$50", "$100", "Other"]),
        field("anonymous", "checkbox", "Recognition preference", false, ["I prefer to remain anonymous"]),
      ],
    }),
  },
];
