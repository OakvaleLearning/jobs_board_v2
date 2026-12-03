import { z } from "zod";
import { CURRENCIES, SERVICE_STATES } from "@/lib/constants";

export const jobSchema = z
  .object({
    title: z.string().trim().min(4, "Enter a clear job title."),
    workforceCategoryId: z.string().min(1, "Select the workforce category."),
    careTypeIds: z.array(z.string()).min(1, "Select at least one care type."),
    description: z.string().trim().min(40, "Describe the role in at least 40 characters."),
    state: z.enum(SERVICE_STATES, { error: "Select the state where the work is based." }),
    lga: z.string().trim().optional(),
    employmentType: z.enum(["FULL_TIME", "PART_TIME", "SHIFT", "LIVE_IN", "CONTRACT"]),
    salaryMin: z.coerce.number().int().positive().optional(),
    salaryMax: z.coerce.number().int().positive().optional(),
    salaryCurrency: z.enum(CURRENCIES),
    backgroundCheckRequired: z.boolean(),
    visibility: z.enum(["PUBLIC", "RESTRICTED"]),
  })
  .refine(
    (d) => !d.salaryMin || !d.salaryMax || d.salaryMax >= d.salaryMin,
    { message: "Maximum salary must be at least the minimum.", path: ["salaryMax"] },
  );

export type JobInput = z.infer<typeof jobSchema>;
