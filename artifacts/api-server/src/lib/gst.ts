export const HSN_BY_KEYWORD: Array<{ kws: string[]; code: string; label: string }> = [
  { kws: ["website", "web app", "frontend", "backend", "saas", "software"], code: "998314", label: "IT design and development services" },
  { kws: ["design", "logo", "ui", "ux", "branding", "graphic"], code: "998312", label: "Design services" },
  { kws: ["consult", "advisory", "strategy"], code: "998311", label: "Management consulting" },
  { kws: ["seo", "marketing", "ads", "ppc", "social media"], code: "998361", label: "Advertising services" },
  { kws: ["content", "writing", "copy", "blog", "article"], code: "998313", label: "Content/translation services" },
  { kws: ["video", "edit", "animation", "motion"], code: "998387", label: "Audio-visual production" },
  { kws: ["photo", "photography"], code: "998383", label: "Photography services" },
  { kws: ["repair", "maintenance"], code: "998719", label: "Maintenance and repair" },
  { kws: ["training", "course", "tuition", "coaching"], code: "999293", label: "Training and education" },
];

export function detectHsn(description: string): string {
  const d = description.toLowerCase();
  for (const row of HSN_BY_KEYWORD) {
    if (row.kws.some((kw) => d.includes(kw))) return row.code;
  }
  return "999900";
}

export function detectGstType(
  businessStateCode: string,
  clientStateCode: string,
): "CGST_SGST" | "IGST" {
  if (!businessStateCode || !clientStateCode) return "CGST_SGST";
  return businessStateCode.trim() === clientStateCode.trim() ? "CGST_SGST" : "IGST";
}

export interface GstBreakdown {
  subtotal: number;
  gstType: "CGST_SGST" | "IGST";
  cgstRate: number;
  sgstRate: number;
  igstRate: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalAmount: number;
}

export function computeGst(
  subtotal: number,
  gstType: "CGST_SGST" | "IGST",
  totalRate = 18,
): GstBreakdown {
  const r2 = (n: number) => Math.round(n * 100) / 100;
  if (gstType === "IGST") {
    const igst = r2((subtotal * totalRate) / 100);
    return {
      subtotal: r2(subtotal),
      gstType,
      cgstRate: 0,
      sgstRate: 0,
      igstRate: totalRate,
      cgstAmount: 0,
      sgstAmount: 0,
      igstAmount: igst,
      totalAmount: r2(subtotal + igst),
    };
  }
  const half = totalRate / 2;
  const cgst = r2((subtotal * half) / 100);
  const sgst = r2((subtotal * half) / 100);
  return {
    subtotal: r2(subtotal),
    gstType,
    cgstRate: half,
    sgstRate: half,
    igstRate: 0,
    cgstAmount: cgst,
    sgstAmount: sgst,
    igstAmount: 0,
    totalAmount: r2(subtotal + cgst + sgst),
  };
}

export const INDIAN_STATES: Array<{ name: string; code: string }> = [
  { name: "Andhra Pradesh", code: "37" },
  { name: "Arunachal Pradesh", code: "12" },
  { name: "Assam", code: "18" },
  { name: "Bihar", code: "10" },
  { name: "Chhattisgarh", code: "22" },
  { name: "Goa", code: "30" },
  { name: "Gujarat", code: "24" },
  { name: "Haryana", code: "06" },
  { name: "Himachal Pradesh", code: "02" },
  { name: "Jharkhand", code: "20" },
  { name: "Karnataka", code: "29" },
  { name: "Kerala", code: "32" },
  { name: "Madhya Pradesh", code: "23" },
  { name: "Maharashtra", code: "27" },
  { name: "Manipur", code: "14" },
  { name: "Meghalaya", code: "17" },
  { name: "Mizoram", code: "15" },
  { name: "Nagaland", code: "13" },
  { name: "Odisha", code: "21" },
  { name: "Punjab", code: "03" },
  { name: "Rajasthan", code: "08" },
  { name: "Sikkim", code: "11" },
  { name: "Tamil Nadu", code: "33" },
  { name: "Telangana", code: "36" },
  { name: "Tripura", code: "16" },
  { name: "Uttar Pradesh", code: "09" },
  { name: "Uttarakhand", code: "05" },
  { name: "West Bengal", code: "19" },
  { name: "Andaman and Nicobar Islands", code: "35" },
  { name: "Chandigarh", code: "04" },
  { name: "Dadra and Nagar Haveli and Daman and Diu", code: "26" },
  { name: "Delhi", code: "07" },
  { name: "Jammu and Kashmir", code: "01" },
  { name: "Ladakh", code: "38" },
  { name: "Lakshadweep", code: "31" },
  { name: "Puducherry", code: "34" },
];

export function findStateByName(name: string): { name: string; code: string } | null {
  const n = name.trim().toLowerCase();
  if (!n) return null;
  return (
    INDIAN_STATES.find(
      (s) =>
        s.name.toLowerCase() === n ||
        s.name.toLowerCase().includes(n) ||
        n.includes(s.name.toLowerCase()),
    ) ?? null
  );
}
