import { SERVICE_STATES, stateLabel } from "@/lib/constants";
import type { AssessmentType } from "@/generated/prisma/client";

type FieldRules = {
  /** Must be filled in before the assessment can be saved. */
  required?: boolean;
  /** Inclusive whole-number range for number fields. */
  min?: number;
  max?: number;
};

export type AssessmentField =
  | ({ name: string; label: string; type: "text" | "number" | "textarea" } & FieldRules)
  | ({
      name: string;
      label: string;
      type: "select";
      options: string[];
      /** Display text for stored option values, where they differ. */
      optionLabels?: Record<string, string>;
    } & FieldRules);

/** Diaspora Care Needs Assessment (brief §10.1). */
export const careNeedsFields: AssessmentField[] = [
  { name: "recipientName", label: "Care recipient name", type: "text", required: true },
  { name: "recipientAge", label: "Age", type: "number", required: true, min: 0, max: 120 },
  { name: "relationship", label: "Relationship to you", type: "text", required: true },
  { name: "medicalConditions", label: "Medical conditions & mobility status", type: "textarea", required: true },
  { name: "medication", label: "Medication management requirements", type: "textarea" },
  {
    name: "specialistNeeds",
    label: "Specialist care needs",
    type: "select",
    options: ["None", "Post-surgical", "Dementia", "Palliative", "Other"],
  },
  {
    name: "languagePreference",
    label: "Language preference",
    type: "select",
    options: ["English", "Yoruba", "Igbo", "Hausa", "Other"],
  },
  { name: "culturalDietary", label: "Cultural or dietary requirements", type: "textarea" },
  { name: "accommodation", label: "Accommodation", type: "select", options: ["Live-in", "Live-out"], required: true },
  { name: "hoursPerDay", label: "Hours per day", type: "number", required: true, min: 1, max: 24 },
  { name: "daysPerWeek", label: "Days per week", type: "number", required: true, min: 1, max: 7 },
  {
    name: "state",
    label: "State",
    type: "select",
    options: [...SERVICE_STATES],
    optionLabels: Object.fromEntries(SERVICE_STATES.map((s) => [s, stateLabel(s)])),
    required: true,
  },
  { name: "lga", label: "LGA / area", type: "text" },
  {
    name: "urgency",
    label: "Urgency",
    type: "select",
    options: ["Immediate — within 2 weeks", "Planned — within 1 month", "Future"],
    required: true,
  },
  { name: "budget", label: "Budget indication (optional)", type: "text" },
];

/** Corporate Crèche Workforce Requirements (brief §10.2). */
export const workforceFields: AssessmentField[] = [
  { name: "staffRequired", label: "Number of crèche staff required", type: "number", required: true, min: 1, max: 500 },
  {
    name: "ageRanges",
    label: "Age range of children served",
    type: "select",
    options: ["0–12 months", "1–3 years", "3–5 years", "Mixed (all ages)"],
    required: true,
  },
  { name: "hoursOfOperation", label: "Hours of operation", type: "text", required: true },
  { name: "specificSkills", label: "Specific skills required (SEND, Montessori, infant first aid…)", type: "textarea" },
  { name: "upskillStaff", label: "Existing staff to upskill (number & names)", type: "textarea" },
  { name: "budget", label: "Budget parameters (optional)", type: "text" },
];

export function fieldsForType(type: AssessmentType): AssessmentField[] {
  return type === "CARE_NEEDS" ? careNeedsFields : workforceFields;
}

/** The assessment a given employer kind must complete. */
export function assessmentTypeForKind(kind: string): AssessmentType {
  return kind === "ORGANIZATION" ? "WORKFORCE_REQUIREMENTS" : "CARE_NEEDS";
}

/** Checks submitted assessment answers against each field's rules. Returns a { field: message } map. */
export function validateAssessment(fields: AssessmentField[], data: Record<string, string>): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const f of fields) {
    const value = data[f.name];
    if (!value) {
      if (f.required) errors[f.name] = f.type === "select" ? "Please choose an option." : "This field is required.";
      continue;
    }
    if (f.type === "select" && !f.options.includes(value)) {
      errors[f.name] = "Please choose one of the options.";
    }
    if (f.type === "number") {
      const n = Number(value);
      if (!Number.isInteger(n)) errors[f.name] = "Enter a whole number.";
      else if (f.min != null && n < f.min) errors[f.name] = `Must be at least ${f.min}.`;
      else if (f.max != null && n > f.max) errors[f.name] = `Must be ${f.max} or less.`;
    }
  }
  return errors;
}
