
import { describe, expect, it, vi, beforeEach } from "vitest";
import { appRouter } from "./routers";
import { LOCAL_SESSION_COOKIE } from "./_core/localCookies";
import { deleteLocalSession } from "./_core/localAuth";
import type { TrpcContext } from "./_core/context";

vi.mock("./_core/localAuth", async importOriginal => {
  const actual =
    await importOriginal<typeof import("./_core/localAuth")>();

  return {
    ...actual,
    deleteLocalSession: vi.fn().mockResolvedValue(undefined),
  };
});

type CookieCall = {
  name: string;
  options: Record<string, unknown>;
};

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

// Token fictício com 64 caracteres hexadecimais.
const TEST_TOKEN = "a".repeat(64);

function createAuthContext(
  secure = true,
  withToken = true
): {
  ctx: TrpcContext;
  clearedCookies: CookieCall[];
} {
  const clearedCookies: CookieCall[] = [];

  const user: AuthenticatedUser = {
    id: 1,
    openId: null,
    email: "sample@example.com",
    name: "Sample User",
    passwordHash: null,
    loginMethod: "local",
    role: "user",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };

  const ctx: TrpcContext = {
    user,
    req: {
      protocol: secure ? "https" : "http",
      secure,
      headers: withToken
        ? {
            cookie: `${LOCAL_SESSION_COOKIE}=${TEST_TOKEN}`,
          }
        : {},
    } as TrpcContext["req"],

    res: {
      clearCookie: (
        name: string,
        options: Record<string, unknown>
      ) => {
        clearedCookies.push({ name, options });
      },
    } as TrpcContext["res"],
  };

  return { ctx, clearedCookies };
}

describe("auth.logout", () => {
  beforeEach(() => {
    vi.resetAllMocks();

    vi.mocked(deleteLocalSession).mockResolvedValue(undefined);
  });

  it("invalidates the local session and clears the cookie", async () => {
    const { ctx, clearedCookies } = createAuthContext();

    const caller = appRouter.createCaller(ctx);

    const result = await caller.auth.logout();

    expect(result).toEqual({ success: true });

    expect(deleteLocalSession).toHaveBeenCalledTimes(1);

    expect(deleteLocalSession).toHaveBeenCalledWith(TEST_TOKEN);

    expect(clearedCookies).toHaveLength(1);

    expect(clearedCookies[0]?.name).toBe(LOCAL_SESSION_COOKIE);

    expect(clearedCookies[0]?.options).toMatchObject({
      secure: true,
      sameSite: "lax",
      httpOnly: true,
      path: "/",
    });
  });

  it("allows local session cookies over HTTP", async () => {
    const { ctx, clearedCookies } = createAuthContext(false);

    const caller = appRouter.createCaller(ctx);

    await caller.auth.logout();

    expect(clearedCookies[0]?.options).toMatchObject({
      secure: false,
      sameSite: "lax",
    });
  });

  it("allows logout without an existing session", async () => {
    const { ctx, clearedCookies } = createAuthContext(false, false);

    ctx.user = null;

    const caller = appRouter.createCaller(ctx);

    const result = await caller.auth.logout();

    expect(result).toEqual({ success: true });

    expect(deleteLocalSession).not.toHaveBeenCalled();

    expect(clearedCookies).toHaveLength(1);

    expect(clearedCookies[0]?.name).toBe(LOCAL_SESSION_COOKIE);
  });

  it("reports an error when session invalidation fails", async () => {
    const { ctx, clearedCookies } = createAuthContext();

    vi.mocked(deleteLocalSession).mockRejectedValueOnce(
      new Error("Database unavailable")
    );

    const caller = appRouter.createCaller(ctx);

    await expect(caller.auth.logout()).rejects.toMatchObject({
      code: "INTERNAL_SERVER_ERROR",
    });

    expect(deleteLocalSession).toHaveBeenCalledWith(TEST_TOKEN);

    expect(clearedCookies).toHaveLength(0);
  });
});
