import { db, profilesTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const SINGLETON_USER_ID = 1;

export async function getOrCreateProfile() {
  const [existing] = await db
    .select()
    .from(profilesTable)
    .where(eq(profilesTable.id, SINGLETON_USER_ID));
  if (existing) return existing;
  const [created] = await db
    .insert(profilesTable)
    .values({ id: SINGLETON_USER_ID })
    .returning();
  if (!created) throw new Error("Failed to create profile");
  return created;
}

export const CURRENT_USER_ID = SINGLETON_USER_ID;
