import { pgTable, serial, text, integer, timestamp } from "drizzle-orm/pg-core";

export const profilesTable = pgTable("profiles", {
  id: serial("id").primaryKey(),
  businessName: text("business_name").notNull().default("Your Business"),
  fullName: text("full_name").notNull().default(""),
  email: text("email").notNull().default(""),
  phone: text("phone").notNull().default(""),
  gstin: text("gstin").notNull().default(""),
  businessAddress: text("business_address").notNull().default(""),
  city: text("city").notNull().default(""),
  state: text("state").notNull().default(""),
  stateCode: text("state_code").notNull().default(""),
  bankAccountName: text("bank_account_name").notNull().default(""),
  bankAccountNumber: text("bank_account_number").notNull().default(""),
  bankIfsc: text("bank_ifsc").notNull().default(""),
  bankName: text("bank_name").notNull().default(""),
  upiId: text("upi_id").notNull().default(""),
  logoUrl: text("logo_url").notNull().default(""),
  signatureName: text("signature_name").notNull().default(""),
  invoicePrefix: text("invoice_prefix").notNull().default("INV"),
  invoiceNotes: text("invoice_notes").notNull().default(""),
  credits: integer("credits").notNull().default(3),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type ProfileRow = typeof profilesTable.$inferSelect;
