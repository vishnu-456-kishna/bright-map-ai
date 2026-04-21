import { Router, type IRouter } from "express";
import { and, desc, eq, gte, sql } from "drizzle-orm";
import { db, invoicesTable } from "@workspace/db";
import { CURRENT_USER_ID, getOrCreateProfile } from "../lib/userContext";
import { serializeInvoice } from "../lib/serializers";

const router: IRouter = Router();

router.get("/dashboard/summary", async (_req, res): Promise<void> => {
  const profile = await getOrCreateProfile();
  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);

  const [{ totalInvoices }] = await db
    .select({ totalInvoices: sql<number>`count(*)::int` })
    .from(invoicesTable)
    .where(eq(invoicesTable.userId, CURRENT_USER_ID));

  const [{ sentThisMonth }] = await db
    .select({ sentThisMonth: sql<number>`count(*)::int` })
    .from(invoicesTable)
    .where(
      and(
        eq(invoicesTable.userId, CURRENT_USER_ID),
        eq(invoicesTable.status, "sent"),
        gte(invoicesTable.createdAt, startOfMonth),
      ),
    );

  const [{ paidInvoices }] = await db
    .select({ paidInvoices: sql<number>`count(*)::int` })
    .from(invoicesTable)
    .where(
      and(eq(invoicesTable.userId, CURRENT_USER_ID), eq(invoicesTable.status, "paid")),
    );

  const [{ draftInvoices }] = await db
    .select({ draftInvoices: sql<number>`count(*)::int` })
    .from(invoicesTable)
    .where(
      and(eq(invoicesTable.userId, CURRENT_USER_ID), eq(invoicesTable.status, "draft")),
    );

  const [{ revenueThisMonth }] = await db
    .select({
      revenueThisMonth: sql<string>`coalesce(sum(${invoicesTable.totalAmount}), 0)::text`,
    })
    .from(invoicesTable)
    .where(
      and(
        eq(invoicesTable.userId, CURRENT_USER_ID),
        gte(invoicesTable.createdAt, startOfMonth),
      ),
    );

  res.json({
    totalInvoices: Number(totalInvoices) || 0,
    creditsRemaining: profile.credits,
    sentThisMonth: Number(sentThisMonth) || 0,
    revenueThisMonth: Number(revenueThisMonth) || 0,
    paidInvoices: Number(paidInvoices) || 0,
    draftInvoices: Number(draftInvoices) || 0,
  });
});

router.get("/dashboard/recent", async (_req, res): Promise<void> => {
  await getOrCreateProfile();
  const rows = await db
    .select()
    .from(invoicesTable)
    .where(eq(invoicesTable.userId, CURRENT_USER_ID))
    .orderBy(desc(invoicesTable.createdAt))
    .limit(5);
  res.json(rows.map(serializeInvoice));
});

router.get("/dashboard/monthly", async (_req, res): Promise<void> => {
  await getOrCreateProfile();
  const sinceDate = new Date();
  sinceDate.setMonth(sinceDate.getMonth() - 5);
  sinceDate.setDate(1);
  sinceDate.setHours(0, 0, 0, 0);

  const rows = await db
    .select({
      month: sql<string>`to_char(date_trunc('month', ${invoicesTable.createdAt}), 'YYYY-MM')`,
      revenue: sql<string>`coalesce(sum(${invoicesTable.totalAmount}), 0)::text`,
      invoices: sql<number>`count(*)::int`,
    })
    .from(invoicesTable)
    .where(
      and(
        eq(invoicesTable.userId, CURRENT_USER_ID),
        gte(invoicesTable.createdAt, sinceDate),
      ),
    )
    .groupBy(sql`date_trunc('month', ${invoicesTable.createdAt})`)
    .orderBy(sql`date_trunc('month', ${invoicesTable.createdAt})`);

  const byMonth = new Map(rows.map((r) => [r.month, r]));
  const out: Array<{ month: string; revenue: number; invoices: number }> = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date();
    d.setMonth(d.getMonth() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const row = byMonth.get(key);
    out.push({
      month: d.toLocaleString("en-US", { month: "short" }),
      revenue: row ? Number(row.revenue) : 0,
      invoices: row ? Number(row.invoices) : 0,
    });
  }
  res.json(out);
});

export default router;
