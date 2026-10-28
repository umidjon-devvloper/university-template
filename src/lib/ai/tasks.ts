import { aiComplete } from "./router";

export async function suggestTemplateFieldMapping(args: {
  templateFields: Array<{ key: string; label: string; type?: string }>;
  sourceText: string;
  jobRef?: string;
}) {
  const sys =
    "You help map arbitrary submitted document text to a strict template. " +
    "Return ONLY compact JSON. Never invent values. If a value is unknown, set it to null and add it to `missing`. " +
    "Preserve data exactly as it appears in the source — do not paraphrase names, dates, or numbers.";

  const prompt = `Template fields:\n${JSON.stringify(args.templateFields, null, 2)}

Submitted text (may be partial, in any format):
"""
${args.sourceText.slice(0, 15000)}
"""

Return JSON of shape:
{
  "values": { "<field_key>": "<extracted value or null>" },
  "missing": ["<field_key>", ...],
  "confidence": { "<field_key>": 0..1 }
}`;

  const resp = await aiComplete({
    taskType: "map_template_fields",
    system: sys,
    prompt,
    jsonSchema: { type: "object" },
    jobRef: args.jobRef,
    maxTokens: 1500,
  });
  return resp.json as {
    values: Record<string, string | null>;
    missing: string[];
    confidence: Record<string, number>;
  };
}
