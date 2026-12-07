
import type { CreateExpressContextOptions } from "@trpc/server/adapters/express";
import type { User } from "../../drizzle/schema";

import { getLocalSessionToken } from "./localCookies";
import { getUserFromLocalSession } from "./localAuth";

export type TrpcContext = {
  req: CreateExpressContextOptions["req"];
  res: CreateExpressContextOptions["res"];
  user: User | null;
};

export async function createContext(
  opts: CreateExpressContextOptions
): Promise<TrpcContext> {
  let user: User | null = null;

  // Autenticação exclusiva do PlayerBoost.
  const localToken = getLocalSessionToken(opts.req);

  if (localToken) {
    try {
      user = await getUserFromLocalSession(localToken);
    } catch (error) {
      console.error(
        "[PlayerBoost] Error validating local session:",
        error
      );

      user = null;
    }
  }

  return {
    req: opts.req,
    res: opts.res,
    user,
  };
}
