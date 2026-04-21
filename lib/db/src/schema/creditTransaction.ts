import { pgTable, serial, text, integer, timestamp } from "drizzle-orm/pg-core";

export const creditTransactionsTable = pgTable("credit_transactions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().default(1),
  kind: text("kind").notNull(),
  delta: integer("delta").notNull(),
  balanceAfter: integer("balance_after").notNull(),
  description: text("description").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type CreditTransactionRow = typeof creditTransactionsTable.$inferSelect;
