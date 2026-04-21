export interface CreditPackDef {
  id: string;
  credits: number;
  priceInr: number;
  popular: boolean;
  label: string;
}

export const CREDIT_PACKS: CreditPackDef[] = [
  { id: "starter", credits: 10, priceInr: 99, popular: false, label: "Starter" },
  { id: "pro", credits: 25, priceInr: 199, popular: true, label: "Pro" },
  { id: "business", credits: 60, priceInr: 399, popular: false, label: "Business" },
  { id: "agency", credits: 150, priceInr: 799, popular: false, label: "Agency" },
];
