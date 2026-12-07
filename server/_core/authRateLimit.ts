
import type { Request } from "express";
import { TRPCError } from "@trpc/server";

const WINDOW_MS = 60 * 1000;
const MAX_ATTEMPTS = 5;

type AttemptRecord = {
  count: number;
  resetAt: number;
};

const attempts = new Map<string, AttemptRecord>();

export function checkAuthRateLimit(
  req: Request
): void {
  const now = Date.now();

  // Utilizar o IP identificado pelo Express.
  const ip =
    req.ip ?? req.socket.remoteAddress ?? "unknown";

  const existing = attempts.get(ip);

  if (!existing || now >= existing.resetAt) {
    attempts.set(ip, {
      count: 1,
      resetAt: now + WINDOW_MS,
    });
    return;
  }

  if (existing.count >= MAX_ATTEMPTS) {
    throw new TRPCError({
      code: "TOO_MANY_REQUESTS",
      message:
        "Demasiadas tentativas. Aguarda um minuto e tenta novamente.",
    });
  }

  existing.count += 1;

  // Remover registos expirados para limitar a memória.
  if (attempts.size > 10000) {
    attempts.forEach((record, key) => {
      if (now >= record.resetAt) {
        attempts.delete(key);
      }
    });
  }
}
