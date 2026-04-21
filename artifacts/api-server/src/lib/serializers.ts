import type { InvoiceRow, ProfileRow, CreditTransactionRow } from "@workspace/db";

export function serializeProfile(p: ProfileRow) {
  return {
    id: p.id,
    businessName: p.businessName,
    fullName: p.fullName,
    email: p.email,
    phone: p.phone,
    gstin: p.gstin,
    businessAddress: p.businessAddress,
    city: p.city,
    state: p.state,
    stateCode: p.stateCode,
    bankAccountName: p.bankAccountName,
    bankAccountNumber: p.bankAccountNumber,
    bankIfsc: p.bankIfsc,
    bankName: p.bankName,
    upiId: p.upiId,
    logoUrl: p.logoUrl,
    signatureName: p.signatureName,
    invoicePrefix: p.invoicePrefix,
    invoiceNotes: p.invoiceNotes,
  };
}

export function serializeInvoice(inv: InvoiceRow) {
  return {
    id: inv.id,
    invoiceNumber: inv.invoiceNumber,
    clientName: inv.clientName,
    clientEmail: inv.clientEmail,
    clientPhone: inv.clientPhone,
    clientAddress: inv.clientAddress,
    clientCity: inv.clientCity,
    clientState: inv.clientState,
    clientStateCode: inv.clientStateCode,
    clientGstin: inv.clientGstin,
    items: inv.items as unknown,
    subtotal: Number(inv.subtotal),
    gstType: inv.gstType,
    cgstRate: Number(inv.cgstRate),
    sgstRate: Number(inv.sgstRate),
    igstRate: Number(inv.igstRate),
    cgstAmount: Number(inv.cgstAmount),
    sgstAmount: Number(inv.sgstAmount),
    igstAmount: Number(inv.igstAmount),
    totalAmount: Number(inv.totalAmount),
    notes: inv.notes,
    invoiceDate: inv.invoiceDate.toISOString(),
    dueDate: inv.dueDate.toISOString(),
    status: inv.status,
    createdAt: inv.createdAt.toISOString(),
  };
}

export function serializeTxn(t: CreditTransactionRow) {
  return {
    id: t.id,
    kind: t.kind,
    delta: t.delta,
    balanceAfter: t.balanceAfter,
    description: t.description,
    createdAt: t.createdAt.toISOString(),
  };
}
