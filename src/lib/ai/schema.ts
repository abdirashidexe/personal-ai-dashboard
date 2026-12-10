/**
 * Compact model-output schema for the Ollama organiser.
 *
 * Uses short keys so the model's context budget is spent on reasoning, not field names.
 * z.strictObject rejects unknown keys (additionalProperties: false in JSON Schema).
 * z.string().overwrite() strips control characters and is compatible with z.toJSONSchema.
 */

import { z } from "zod";
import { CategorySchema, ItemTypeSchema } from "@/lib/schemas";

// ---- string helpers ----

/** Strip C0 control characters and DEL (0x7f); used via .overwrite() so toJSONSchema works. */
const sanitize = (s: string) => s.replace(/[\x00-\x1f\x7f]/g, "");

/** Safe bounded string: control chars stripped, max length enforced. */
const safeStr = (maxLen: number) =>
  z.string().max(maxLen).overwrite(sanitize);

/** HH:mm time string (24-hour). */
const HHmm = z
  .string()
  .regex(/^\d{2}:\d{2}$/)
  .overwrite(sanitize);

/** YYYY-MM-DD date string. */
const YYYYMMDD = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .overwrite(sanitize);

// ---- per-item schema ----

/**
 * One item as the model outputs it.
 *
 * | Key | Meaning                                  | Maps to DraftItem field      |
 * |-----|------------------------------------------|------------------------------|
 * | i   | global chunk index (int ≥ 0)             | —                            |
 * | t   | item type                                | type                         |
 * | ti  | title (original wording, max 200)        | title                        |
 * | c   | category enum                            | category                     |
 * | d   | YYYY-MM-DD date                          | dueDate (task) / date (event)|
 * | st  | HH:mm start time (events)                | startTime                    |
 * | tm  | HH:mm time (routines)                    | time                         |
 * | du  | duration in minutes (1–1440)             | durationMin                  |
 * | cd  | condition text (max 200)                 | condition.text               |
 * | dp  | dependency text (max 200)                | dependency.text              |
 * | r   | recurrence literal                       | recurrence                   |
 * | ln  | list name (max 60)                       | listName                     |
 * | u   | uncertain (vague date/time)              | uncertain                    |
 */
export const ModelItemSchema = z.strictObject({
  i: z.number().int().min(0),
  t: ItemTypeSchema,
  ti: safeStr(200),
  c: CategorySchema.optional(),
  d: YYYYMMDD.optional(),
  st: HHmm.optional(),
  tm: HHmm.optional(),
  du: z.number().int().min(1).max(1440).optional(),
  cd: safeStr(200).optional(),
  dp: safeStr(200).optional(),
  r: z.literal("daily").optional(),
  ln: safeStr(60).optional(),
  u: z.boolean().optional(),
});

export type ModelItem = z.infer<typeof ModelItemSchema>;

/** Top-level model output: a list of items. */
export const ModelOutputSchema = z.strictObject({
  items: z.array(ModelItemSchema),
});

export type ModelOutput = z.infer<typeof ModelOutputSchema>;

/**
 * JSON Schema object derived from ModelOutputSchema — passed as `format` to
 * Ollama so it constrains the model's output via grammar-based sampling.
 * The `$schema` field is stripped; Ollama does not need it.
 *
 * Post-generation patch: `c` (category) is added to the items `required` array
 * so the grammar forces the model to output a category on every item.
 * Zod keeps `c` optional so existing tests and fallback handling are unaffected.
 */
export const modelOutputJsonSchema: Record<string, unknown> = (() => {
  const full = z.toJSONSchema(ModelOutputSchema) as Record<string, unknown>;
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { $schema: _ignored, ...rest } = full;

  // Patch: add "c" to the required array of the per-item schema so the
  // grammar-based sampler always emits a category.
  try {
    const schema = rest as {
      properties: {
        items: {
          items: { required?: string[] };
        };
      };
    };
    const itemSchema = schema.properties.items.items;
    if (Array.isArray(itemSchema.required) && !itemSchema.required.includes("c")) {
      itemSchema.required = [...itemSchema.required, "c"];
    }
  } catch {
    // If the generated schema shape ever changes, the patch fails silently
    // and behaviour degrades gracefully (category becomes optional again).
  }

  return rest;
})();
