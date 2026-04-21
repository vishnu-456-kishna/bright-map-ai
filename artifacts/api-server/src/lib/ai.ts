import { anthropic } from "@workspace/integrations-anthropic-ai";
import {
  computeGst,
  detectGstType,
  detectHsn,
  findStateByName,
  type GstBreakdown,
} from "./gst";

const MODEL = "claude-sonnet-4-6";

const SYSTEM_PROMPT = `You are an expert Indian GST invoice extractor. Given a free-text description (Hindi, English, or Hinglish) or an image of a payment/order screenshot, extract structured invoice data.

Return STRICT JSON only (no prose, no markdown fences) with this shape:
{
  "clientName": string,
  "clientEmail": string,
  "clientPhone": string,
  "clientCity": string,
  "clientState": string,
  "clientAddress": string,
  "clientGstin": string,
  "items": [{ "description": string, "quantity": number, "rate": number, "amount": number }],
  "notes": string
}

Rules:
- If only a single line is given (e.g. "Rahul website 50000 Delhi"), produce one line item with description="website" (or whichever service), quantity=1, rate=50000, amount=50000, clientName="Rahul", clientCity="Delhi", clientState="Delhi".
- Recognise Hindi/Hinglish words (वेबसाइट → website, डिज़ाइन → design, etc.).
- Always return valid JSON. Use empty string "" for missing fields, never null. Use 0 for missing numbers.
- Never include code fences. Never include any text outside the JSON.
- The amount should equal quantity * rate.`;

interface RawDraft {
  clientName: string;
  clientEmail?: string;
  clientPhone?: string;
  clientCity?: string;
  clientState?: string;
  clientAddress?: string;
  clientGstin?: string;
  items: Array<{ description: string; quantity: number; rate: number; amount: number }>;
  notes?: string;
}

function tryParseJson(s: string): RawDraft | null {
  const trimmed = s.trim();
  const cleaned = trimmed
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();
  try {
    return JSON.parse(cleaned) as RawDraft;
  } catch {
    const m = cleaned.match(/\{[\s\S]*\}/);
    if (!m) return null;
    try {
      return JSON.parse(m[0]) as RawDraft;
    } catch {
      return null;
    }
  }
}

export interface BusinessContext {
  businessStateCode: string;
  defaultGstRate?: number;
}

function enrichDraft(raw: RawDraft, ctx: BusinessContext) {
  const state = findStateByName(raw.clientState ?? "");
  const clientStateCode = state?.code ?? "";
  const clientState = state?.name ?? raw.clientState ?? "";

  const items = (raw.items ?? []).map((it) => {
    const quantity = Number(it.quantity) || 1;
    const rate = Number(it.rate) || 0;
    const amount = Number(it.amount) || quantity * rate;
    return {
      description: String(it.description ?? "Service"),
      hsnSac: detectHsn(String(it.description ?? "")),
      quantity,
      rate,
      amount,
    };
  });

  const subtotal = items.reduce((s, it) => s + it.amount, 0);
  const gstType = detectGstType(ctx.businessStateCode, clientStateCode);
  const gst: GstBreakdown = computeGst(subtotal, gstType, ctx.defaultGstRate ?? 18);

  return {
    clientName: raw.clientName ?? "",
    clientEmail: raw.clientEmail ?? "",
    clientPhone: raw.clientPhone ?? "",
    clientCity: raw.clientCity ?? "",
    clientState,
    clientStateCode,
    clientGstin: raw.clientGstin ?? "",
    clientAddress: raw.clientAddress ?? "",
    items,
    subtotal: gst.subtotal,
    gstType: gst.gstType,
    cgstRate: gst.cgstRate,
    sgstRate: gst.sgstRate,
    igstRate: gst.igstRate,
    cgstAmount: gst.cgstAmount,
    sgstAmount: gst.sgstAmount,
    igstAmount: gst.igstAmount,
    totalAmount: gst.totalAmount,
    notes: raw.notes ?? "",
  };
}

export async function extractFromText(text: string, ctx: BusinessContext) {
  const message = await anthropic.messages.create({
    model: MODEL,
    max_tokens: 8192,
    system: SYSTEM_PROMPT,
    messages: [{ role: "user", content: text }],
  });
  const block = message.content[0];
  const textOut = block && block.type === "text" ? block.text : "";
  const raw = tryParseJson(textOut);
  if (!raw) throw new Error("AI response was not valid JSON");
  return enrichDraft(raw, ctx);
}

export async function extractFromImage(
  imageBase64: string,
  mediaType: string,
  ctx: BusinessContext,
) {
  const allowed = ["image/jpeg", "image/png", "image/gif", "image/webp"];
  const mt = (allowed.includes(mediaType) ? mediaType : "image/png") as
    | "image/jpeg"
    | "image/png"
    | "image/gif"
    | "image/webp";
  const message = await anthropic.messages.create({
    model: MODEL,
    max_tokens: 8192,
    system: SYSTEM_PROMPT,
    messages: [
      {
        role: "user",
        content: [
          {
            type: "image",
            source: { type: "base64", media_type: mt, data: imageBase64 },
          },
          {
            type: "text",
            text: "Extract the GST invoice draft from this image. Return JSON only.",
          },
        ],
      },
    ],
  });
  const block = message.content[0];
  const textOut = block && block.type === "text" ? block.text : "";
  const raw = tryParseJson(textOut);
  if (!raw) throw new Error("AI response was not valid JSON");
  return enrichDraft(raw, ctx);
}
