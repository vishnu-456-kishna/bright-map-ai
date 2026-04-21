import { Router, type IRouter } from "express";
import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import {
  db,
  invoicesTable,
  profilesTable,
  creditTransactionsTable,
} from "@workspace/db";
import {
  CreateInvoiceBody,
  ExtractInvoiceFromTextBody,
  ExtractInvoiceFromImageBody,
  UpdateInvoiceStatusBody,
  SendInvoiceBody,
  ListInvoicesQueryParams,
  GetInvoiceParams,
} from "@workspace/api-zod";
import { CURRENT_USER_ID, getOrCreateProfile } from "../lib/userContext";
import { serializeInvoice } from "../lib/serializers";
import { extractFromImage, extractFromText } from "../lib/ai";

const router: IRouter = Router();

router.post("/invoices/extract-text", async (req, res): Promise<void> => {
  const parsed = ExtractInvoiceFromTextBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const profile = await getOrCreateProfile();
  try {
    const draft = await extractFromText(parsed.data.text, {
      businessStateCode: profile.stateCode,
    });
    res.json(draft);
  } catch (err) {
    req.log.error({ err }, "extractFromText failed");
    res.status(500).json({ error: "AI extraction failed" });
  }
});

router.post("/invoices/extract-image", async (req, res): Promise<void> => {
  const parsed = ExtractInvoiceFromImageBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const profile = await getOrCreateProfile();
  try {
    const draft = await extractFromImage(
      parsed.data.imageBase64,
      parsed.data.mediaType,
      { businessStateCode: profile.stateCode },
    );
    res.json(draft);
  } catch (err) {
    req.log.error({ err }, "extractFromImage failed");
    res.status(500).json({ error: "AI extraction failed" });
  }
});

router.get("/invoices", async (req, res): Promise<void> => {
  const parsed = ListInvoicesQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  await getOrCreateProfile();
  const conditions = [eq(invoicesTable.userId, CURRENT_USER_ID)];
  if (parsed.data.status && parsed.data.status !== "all") {
    conditions.push(eq(invoicesTable.status, parsed.data.status));
  }
  if (parsed.data.q && parsed.data.q.trim()) {
    const q = `%${parsed.data.q.trim()}%`;
    conditions.push(
      or(
        ilike(invoicesTable.clientName, q),
        ilike(invoicesTable.invoiceNumber, q),
        ilike(invoicesTable.notes, q),
      )!,
    );
  }
  const rows = await db
    .select()
    .from(invoicesTable)
    .where(and(...conditions))
    .orderBy(desc(invoicesTable.createdAt))
    .limit(200);
  res.json(rows.map(serializeInvoice));
});

router.post("/invoices", async (req, res): Promise<void> => {
  const parsed = CreateInvoiceBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const profile = await getOrCreateProfile();
  if (profile.credits <= 0) {
    res.status(402).json({ error: "Out of credits" });
    return;
  }

  const draft = parsed.data.draft;
  const now = new Date();
  const due = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  const year = now.getFullYear();
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(invoicesTable)
    .where(eq(invoicesTable.userId, CURRENT_USER_ID));
  const seq = String(Number(count) + 1).padStart(4, "0");
  const prefix = profile.invoicePrefix || "INV";
  const invoiceNumber = `${prefix}-${year}-${seq}`;

  const [inv] = await db
    .insert(invoicesTable)
    .values({
      userId: CURRENT_USER_ID,
      invoiceNumber,
      clientName: draft.clientName,
      clientEmail: draft.clientEmail ?? "",
      clientPhone: draft.clientPhone ?? "",
      clientAddress: draft.clientAddress ?? "",
      clientCity: draft.clientCity ?? "",
      clientState: draft.clientState ?? "",
      clientStateCode: draft.clientStateCode ?? "",
      clientGstin: draft.clientGstin ?? "",
      items: draft.items,
      subtotal: String(draft.subtotal),
      gstType: draft.gstType,
      cgstRate: String(draft.cgstRate ?? 0),
      sgstRate: String(draft.sgstRate ?? 0),
      igstRate: String(draft.igstRate ?? 0),
      cgstAmount: String(draft.cgstAmount ?? 0),
      sgstAmount: String(draft.sgstAmount ?? 0),
      igstAmount: String(draft.igstAmount ?? 0),
      totalAmount: String(draft.totalAmount),
      notes: draft.notes ?? "",
      invoiceDate: now,
      dueDate: due,
      status: "draft",
    })
    .returning();
  if (!inv) {
    res.status(500).json({ error: "Failed to create invoice" });
    return;
  }

  const newBalance = profile.credits - 1;
  await db
    .update(profilesTable)
    .set({ credits: newBalance })
    .where(eq(profilesTable.id, CURRENT_USER_ID));
  await db.insert(creditTransactionsTable).values({
    userId: CURRENT_USER_ID,
    kind: "invoice_generated",
    delta: -1,
    balanceAfter: newBalance,
    description: `Generated invoice ${invoiceNumber} for ${draft.clientName}`,
  });

  res.status(201).json(serializeInvoice(inv));
});

router.get("/invoices/:id", async (req, res): Promise<void> => {
  const params = GetInvoiceParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [inv] = await db
    .select()
    .from(invoicesTable)
    .where(
      and(eq(invoicesTable.id, params.data.id), eq(invoicesTable.userId, CURRENT_USER_ID)),
    );
  if (!inv) {
    res.status(404).json({ error: "Invoice not found" });
    return;
  }
  res.json(serializeInvoice(inv));
});

router.delete("/invoices/:id", async (req, res): Promise<void> => {
  const params = GetInvoiceParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  await db
    .delete(invoicesTable)
    .where(
      and(eq(invoicesTable.id, params.data.id), eq(invoicesTable.userId, CURRENT_USER_ID)),
    );
  res.sendStatus(204);
});

router.patch("/invoices/:id/status", async (req, res): Promise<void> => {
  const params = GetInvoiceParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const body = UpdateInvoiceStatusBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  const [inv] = await db
    .update(invoicesTable)
    .set({ status: body.data.status })
    .where(
      and(eq(invoicesTable.id, params.data.id), eq(invoicesTable.userId, CURRENT_USER_ID)),
    )
    .returning();
  if (!inv) {
    res.status(404).json({ error: "Invoice not found" });
    return;
  }
  res.json(serializeInvoice(inv));
});

router.post("/invoices/:id/send", async (req, res): Promise<void> => {
  const params = GetInvoiceParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const body = SendInvoiceBody.safeParse(req.body ?? {});
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  const updateValues: { status: string; clientEmail?: string } = { status: "sent" };
  if (body.data.clientEmail) updateValues.clientEmail = body.data.clientEmail;
  const [inv] = await db
    .update(invoicesTable)
    .set(updateValues)
    .where(
      and(eq(invoicesTable.id, params.data.id), eq(invoicesTable.userId, CURRENT_USER_ID)),
    )
    .returning();
  if (!inv) {
    res.status(404).json({ error: "Invoice not found" });
    return;
  }
  req.log.info({ id: inv.id, email: inv.clientEmail }, "Invoice marked as sent");
  res.json(serializeInvoice(inv));
});

export default router;
