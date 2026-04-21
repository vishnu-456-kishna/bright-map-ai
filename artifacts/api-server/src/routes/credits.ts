import { Router, type IRouter } from "express";
import { desc, eq } from "drizzle-orm";
import { db, profilesTable, creditTransactionsTable } from "@workspace/db";
import { PurchaseCreditsBody } from "@workspace/api-zod";
import { CURRENT_USER_ID, getOrCreateProfile } from "../lib/userContext";
import { serializeTxn } from "../lib/serializers";
import { CREDIT_PACKS } from "../lib/creditPacks";
import {
  CASHFREE_CONFIGURED,
  CASHFREE_MODE,
  createOrder,
  findPackById,
  getOrder,
} from "../lib/cashfree";

const router: IRouter = Router();

router.get("/credits", async (_req, res): Promise<void> => {
  const profile = await getOrCreateProfile();
  res.json({ credits: profile.credits });
});

router.get("/credits/packs", async (_req, res): Promise<void> => {
  res.json(CREDIT_PACKS);
});

router.get("/credits/transactions", async (_req, res): Promise<void> => {
  await getOrCreateProfile();
  const rows = await db
    .select()
    .from(creditTransactionsTable)
    .where(eq(creditTransactionsTable.userId, CURRENT_USER_ID))
    .orderBy(desc(creditTransactionsTable.createdAt))
    .limit(100);
  res.json(rows.map(serializeTxn));
});

router.get("/credits/payment-config", async (_req, res): Promise<void> => {
  res.json({
    provider: "cashfree",
    configured: CASHFREE_CONFIGURED,
    mode: CASHFREE_MODE,
    appId: process.env.CASHFREE_APP_ID ?? "",
  });
});

router.post("/credits/checkout", async (req, res): Promise<void> => {
  const parsed = PurchaseCreditsBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  if (!CASHFREE_CONFIGURED) {
    res.status(503).json({ error: "Payment provider not configured" });
    return;
  }
  const pack = findPackById(parsed.data.packId);
  if (!pack) {
    res.status(404).json({ error: "Pack not found" });
    return;
  }
  const profile = await getOrCreateProfile();
  const orderId = `inv_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const origin =
    (req.headers.origin as string | undefined) ??
    `${req.protocol}://${req.get("host") ?? "localhost"}`;
  try {
    const order = await createOrder({
      orderId,
      amountInr: pack.priceInr,
      customerId: `user_${CURRENT_USER_ID}`,
      customerName: profile.fullName || profile.businessName || "Customer",
      customerEmail: profile.email,
      customerPhone: profile.phone,
      packId: pack.id,
      returnUrl: `${origin}/credits`,
    });
    await db.insert(creditTransactionsTable).values({
      userId: CURRENT_USER_ID,
      kind: "checkout_initiated",
      delta: 0,
      balanceAfter: profile.credits,
      description: `Started checkout for ${pack.label} pack — ₹${pack.priceInr} (${order.order_id})`,
    });
    res.json({
      orderId: order.order_id,
      paymentSessionId: order.payment_session_id,
      mode: CASHFREE_MODE,
      packId: pack.id,
    });
  } catch (err) {
    req.log.error({ err }, "Cashfree createOrder failed");
    res.status(502).json({ error: "Failed to create payment order" });
  }
});

router.post("/credits/verify", async (req, res): Promise<void> => {
  const orderId = typeof req.body?.orderId === "string" ? req.body.orderId : "";
  const packId = typeof req.body?.packId === "string" ? req.body.packId : "";
  if (!orderId || !packId) {
    res.status(400).json({ error: "orderId and packId are required" });
    return;
  }
  if (!CASHFREE_CONFIGURED) {
    res.status(503).json({ error: "Payment provider not configured" });
    return;
  }
  const pack = findPackById(packId);
  if (!pack) {
    res.status(404).json({ error: "Pack not found" });
    return;
  }
  try {
    const status = await getOrder(orderId);
    if (status.order_status !== "PAID") {
      res.json({ status: status.order_status, credited: false });
      return;
    }

    const existing = await db
      .select()
      .from(creditTransactionsTable)
      .where(eq(creditTransactionsTable.userId, CURRENT_USER_ID));
    const alreadyCredited = existing.some(
      (t) => t.kind === "purchase" && t.description.includes(orderId),
    );
    if (alreadyCredited) {
      const profile = await getOrCreateProfile();
      res.json({ status: "PAID", credited: false, credits: profile.credits });
      return;
    }

    const profile = await getOrCreateProfile();
    const newBalance = profile.credits + pack.credits;
    await db
      .update(profilesTable)
      .set({ credits: newBalance })
      .where(eq(profilesTable.id, CURRENT_USER_ID));
    await db.insert(creditTransactionsTable).values({
      userId: CURRENT_USER_ID,
      kind: "purchase",
      delta: pack.credits,
      balanceAfter: newBalance,
      description: `Purchased ${pack.label} pack — ₹${pack.priceInr} (${orderId})`,
    });
    res.json({ status: "PAID", credited: true, credits: newBalance });
  } catch (err) {
    req.log.error({ err }, "Cashfree verify failed");
    res.status(502).json({ error: "Failed to verify payment" });
  }
});

export default router;
