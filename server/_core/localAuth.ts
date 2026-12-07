
import { randomBytes, createHash } from "node:crypto";
import { eq, and, gt } from "drizzle-orm";

import { userSessions, users } from "../../drizzle/schema";
import { getDb } from "../db";

const SESSION_DURATION_MS = 1000 * 60 * 60 * 24 * 7;

function hashToken(token: string): string {
  return createHash("sha256")
    .update(token)
    .digest("hex");
}

export async function createLocalSession(
  userId: number
): Promise<string> {
  const db = await getDb();

  if (!db) {
    throw new Error("Database unavailable");
  }

  const token = randomBytes(32).toString("hex");
  const tokenHash = hashToken(token);

  const expiresAt = new Date(
    Date.now() + SESSION_DURATION_MS
  );

  await db.insert(userSessions).values({
    userId,
    tokenHash,
    expiresAt,
  });

  return token;
}

export async function getUserFromLocalSession(
  token: string
) {
  if (!/^[a-f0-9]{64}$/.test(token)) {
    return null;
  }

  const db = await getDb();

  if (!db) {
    throw new Error("Database unavailable");
  }

  const tokenHash = hashToken(token);

  const result = await db
    .select({
      user: users,
    })
    .from(userSessions)
    .innerJoin(
      users,
      eq(userSessions.userId, users.id)
    )
    .where(
      and(
        eq(userSessions.tokenHash, tokenHash),
        gt(userSessions.expiresAt, new Date())
      )
    )
    .limit(1);

  return result[0]?.user ?? null;
}

export async function deleteLocalSession(
  token: string
): Promise<void> {
  if (!/^[a-f0-9]{64}$/.test(token)) {
    return;
  }

  const db = await getDb();

  if (!db) {
    throw new Error("Database unavailable");
  }

  await db
    .delete(userSessions)
    .where(
      eq(userSessions.tokenHash, hashToken(token))
    );
}

export const LOCAL_SESSION_DURATION_MS =
  SESSION_DURATION_MS;
