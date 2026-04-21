import { Router, type IRouter } from "express";
import { desc, eq } from "drizzle-orm";
import { db, profilesTable, creditTransactionsTable } from "@workspace/db";
import { PurchaseCreditsBody } from "@workspace/api-zod";
import { CURRENT_USER_ID, getOrCreateProfile } from "../lib/userContext";
import { serializeTxn } from "../lib/serializers";
import { CREDIT_PACKS } from "../lib/creditPacks";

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

router.post("/credits/purchase", async (req, res): Promise<void> => {
  const parsed = PurchaseCreditsBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const pack = CREDIT_PACKS.find((p) => p.id === parsed.data.packId);
  if (!pack) {
    res.status(404).json({ error: "Pack not found" });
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
    description: `Purchased ${pack.label} pack (₹${pack.priceInr})`,
  });
  res.json({ credits: newBalance });
});

export default router;
