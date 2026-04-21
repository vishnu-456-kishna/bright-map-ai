import { CREDIT_PACKS } from "./creditPacks";

const SECRET = process.env.CASHFREE_SECRET_KEY ?? "";
const APP_ID = process.env.CASHFREE_APP_ID ?? "";

// Cashfree test credentials always have "TEST" / "_test_" markers.
// Treat anything else as production.
const IS_TEST =
  SECRET.includes("_test_") ||
  SECRET.toUpperCase().startsWith("CFSK_TEST") ||
  APP_ID.toUpperCase().startsWith("TEST");
const IS_PROD = !IS_TEST;
const BASE_URL = IS_PROD ? "https://api.cashfree.com/pg" : "https://sandbox.cashfree.com/pg";
const API_VERSION = "2025-01-01";

export const CASHFREE_CONFIGURED = Boolean(SECRET && APP_ID);
export const CASHFREE_MODE: "production" | "sandbox" = IS_PROD ? "production" : "sandbox";

interface CreateOrderInput {
  orderId: string;
  amountInr: number;
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  packId: string;
  returnUrl: string;
  notifyUrl?: string;
}

export interface CashfreeOrder {
  order_id: string;
  payment_session_id: string;
  order_status: string;
}

function headers() {
  return {
    "x-client-id": APP_ID,
    "x-client-secret": SECRET,
    "x-api-version": API_VERSION,
    "Content-Type": "application/json",
    Accept: "application/json",
  } satisfies Record<string, string>;
}

export async function createOrder(input: CreateOrderInput): Promise<CashfreeOrder> {
  if (!CASHFREE_CONFIGURED) {
    throw new Error("Cashfree credentials are not configured");
  }
  const body = {
    order_id: input.orderId,
    order_amount: input.amountInr,
    order_currency: "INR",
    customer_details: {
      customer_id: input.customerId,
      customer_name: input.customerName || "Customer",
      customer_email: input.customerEmail || "noreply@invoiceai.app",
      customer_phone: input.customerPhone || "9999999999",
    },
    order_meta: {
      return_url: `${input.returnUrl}?order_id={order_id}`,
      notify_url: input.notifyUrl,
    },
    order_note: `InvoiceAI credit pack ${input.packId}`,
  };
  const res = await fetch(`${BASE_URL}/orders`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Cashfree createOrder failed (${res.status}): ${text}`);
  }
  return (await res.json()) as CashfreeOrder;
}

export interface CashfreeOrderStatus {
  order_id: string;
  order_status: string;
  order_amount: number;
  order_currency: string;
}

export async function getOrder(orderId: string): Promise<CashfreeOrderStatus> {
  if (!CASHFREE_CONFIGURED) throw new Error("Cashfree credentials are not configured");
  const res = await fetch(`${BASE_URL}/orders/${encodeURIComponent(orderId)}`, {
    method: "GET",
    headers: headers(),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Cashfree getOrder failed (${res.status}): ${text}`);
  }
  return (await res.json()) as CashfreeOrderStatus;
}

export function findPackById(packId: string) {
  return CREDIT_PACKS.find((p) => p.id === packId) ?? null;
}
