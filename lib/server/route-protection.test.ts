import { timestampDate } from "@zitadel/client";
import { AuthenticationMethodType } from "@zitadel/proto/zitadel/user/v2/user_service_pb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { mockRedirect } from "@root/test/mocks/next/navigation";
import { EMAIL_VERIFIED_SESSION_METADATA_KEY } from "@lib/server/session";
import { loadActiveSession } from "@lib/session";

import {
  AuthLevel,
  checkAuthenticationLevel,
  checkSessionFactors,
  hasRecentStrongMFA,
  MFA_CLOCK_SKEW_TOLERANCE_MS,
  RECENT_STRONG_MFA_MAX_AGE_MS,
  requiresEmailVerificationInSession,
  requiresStrongMfaSetupVerification,
} from "./route-protection";

vi.mock("@zitadel/client", () => ({
  timestampDate: vi.fn(),
}));

vi.mock("@lib/session", () => ({
  loadMostRecentSession: vi.fn(),
  loadActiveSession: vi.fn(),
}));

vi.mock("@lib/server/session", () => ({
  EMAIL_VERIFIED_SESSION_METADATA_KEY: "emailVerified",
}));

vi.mock("@lib/logger", () => ({
  logMessage: {
    debug: vi.fn(),
  },
}));

describe("route-protection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(timestampDate).mockReturnValue(new Date(Date.now() + 10_000));
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns all false factors when session is null", () => {
    expect(checkSessionFactors(null)).toEqual({
      hasUser: false,
      notExpired: false,
      passwordVerified: false,
      totpVerified: false,
      u2fVerified: false,
      emailVerified: false,
    });
  });

  it("requires strong MFA re-verification before MFA setup when a strong method is configured", () => {
    expect(
      requiresStrongMfaSetupVerification({
        authMethods: [AuthenticationMethodType.TOTP],
        factors: {
          user: { id: "user-123" },
          password: { verifiedAt: {} },
        },
      } as never)
    ).toBe(true);

    expect(
      requiresStrongMfaSetupVerification({
        authMethods: [AuthenticationMethodType.TOTP],
        factors: {
          user: { id: "user-123" },
          password: { verifiedAt: {} },
          totp: { verifiedAt: {} },
        },
      } as never)
    ).toBe(false);

    expect(
      requiresStrongMfaSetupVerification({
        authMethods: [],
        factors: {
          user: { id: "user-123" },
          password: { verifiedAt: {} },
        },
      } as never)
    ).toBe(false);
  });

  describe("hasRecentStrongMFA", () => {
    const sessionWith = (factors: Record<string, unknown>) =>
      ({ factors: { user: { id: "user-123" }, ...factors } }) as never;

    it("is false without a strong MFA factor, even with a verified password", () => {
      expect(hasRecentStrongMFA(sessionWith({ password: { verifiedAt: {} } }))).toBe(false);
      expect(hasRecentStrongMFA(null)).toBe(false);
    });

    it.each(["totp", "webAuthN"])("is true when %s was verified within the window", (factor) => {
      vi.mocked(timestampDate).mockReturnValue(new Date(Date.now() - 60_000));
      expect(hasRecentStrongMFA(sessionWith({ [factor]: { verifiedAt: {} } }))).toBe(true);
    });

    it.each(["totp", "webAuthN"])("is false when %s was verified outside the window", (factor) => {
      vi.mocked(timestampDate).mockReturnValue(
        new Date(Date.now() - RECENT_STRONG_MFA_MAX_AGE_MS - 1_000)
      );
      expect(hasRecentStrongMFA(sessionWith({ [factor]: { verifiedAt: {} } }))).toBe(false);
    });

    it("uses the most recently verified strong factor", () => {
      vi.mocked(timestampDate)
        .mockReturnValueOnce(new Date(Date.now() - 10 * 60 * 60 * 1000))
        .mockReturnValueOnce(new Date(Date.now() - 30_000));
      expect(
        hasRecentStrongMFA(sessionWith({ totp: { verifiedAt: {} }, webAuthN: { verifiedAt: {} } }))
      ).toBe(true);
    });

    describe("window boundaries", () => {
      const now = new Date("2026-12-22T12:00:00.000Z").getTime();
      const verifiedAtOffset = (offsetMs: number) => {
        vi.mocked(timestampDate).mockReturnValue(new Date(now + offsetMs));
        return hasRecentStrongMFA(sessionWith({ totp: { verifiedAt: {} } }));
      };

      beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime(now);
      });

      afterEach(() => {
        vi.useRealTimers();
      });

      it("is true at exactly the maximum age and false just past it", () => {
        expect(verifiedAtOffset(-RECENT_STRONG_MFA_MAX_AGE_MS)).toBe(true);
        expect(verifiedAtOffset(-RECENT_STRONG_MFA_MAX_AGE_MS - 1)).toBe(false);
      });

      it("tolerates a future verifiedAt only within the clock skew allowance", () => {
        expect(verifiedAtOffset(5_000)).toBe(true);
        expect(verifiedAtOffset(MFA_CLOCK_SKEW_TOLERANCE_MS)).toBe(true);
        expect(verifiedAtOffset(MFA_CLOCK_SKEW_TOLERANCE_MS + 1)).toBe(false);
        expect(verifiedAtOffset(10 * 60 * 1000)).toBe(false);
      });
    });
  });

  describe("requiresEmailVerificationInSession", () => {
    it.each([undefined, [], [AuthenticationMethodType.PASSWORD]])(
      "requires email verification without strong MFA or session metadata: %j",
      (authMethods) => {
        expect(requiresEmailVerificationInSession({ authMethods } as never)).toBe(true);
      }
    );

    it.each([new Uint8Array([1]), [1]])(
      "does not require email verification when verified in session: %j",
      (value) => {
        expect(
          requiresEmailVerificationInSession({
            authMethods: [],
            metadata: { [EMAIL_VERIFIED_SESSION_METADATA_KEY]: value },
          } as never)
        ).toBe(false);
      }
    );

    it.each([AuthenticationMethodType.TOTP, AuthenticationMethodType.U2F])(
      "does not require session email verification with configured strong MFA: %s",
      (method) => {
        expect(
          requiresEmailVerificationInSession({
            authMethods: [AuthenticationMethodType.PASSWORD, method],
          } as never)
        ).toBe(false);
      }
    );
  });

  it("fails basic session level when no session exists", async () => {
    vi.mocked(loadActiveSession).mockResolvedValue(undefined as never);

    await expect(checkAuthenticationLevel(AuthLevel.BASIC_SESSION)).rejects.toThrow(
      "NEXT_REDIRECT"
    );
    expect(mockRedirect).toHaveBeenCalledWith("/");
  });

  it("redirects when an invalid session is found ", async () => {
    vi.mocked(timestampDate).mockReturnValue(new Date(Date.now() - 10_000));
    vi.mocked(loadActiveSession).mockResolvedValue({
      factors: {
        user: { id: "user-123" },
        password: { verifiedAt: {} },
      },
      expirationDate: new Date(Date.now() - 5 * 60 * 1000),
      emailVerified: true,
    } as never);

    await expect(checkAuthenticationLevel(AuthLevel.PASSWORD_REQUIRED)).rejects.toThrow(
      "NEXT_REDIRECT"
    );
    expect(mockRedirect).toHaveBeenCalledWith("/");
  });

  it("fails password-required level when password is not verified", async () => {
    vi.mocked(loadActiveSession).mockResolvedValue({
      factors: {
        user: { id: "user-123" },
        password: { verifiedAt: undefined },
      },
      expirationDate: new Date(Date.now()),
      emailVerified: true,
    } as never);

    await expect(checkAuthenticationLevel(AuthLevel.PASSWORD_REQUIRED)).rejects.toThrow(
      "NEXT_REDIRECT"
    );
    expect(mockRedirect).toHaveBeenCalledWith("/");
  });

  it("redirects to verify when email verification is required but missing", async () => {
    vi.mocked(loadActiveSession).mockResolvedValue({
      factors: {
        user: { id: "user-123" },
        password: { verifiedAt: {} },
      },
      expirationDate: new Date(Date.now()),
      requestId: "req-123",
    } as never);

    await expect(
      checkAuthenticationLevel(AuthLevel.PASSWORD_REQUIRED, undefined, {
        requireEmailVerified: true,
      })
    ).rejects.toThrow("NEXT_REDIRECT");

    expect(mockRedirect).toHaveBeenCalledWith("/register/verify?requestId=req-123");
  });

  it("allows initial MFA enrollment with session email verification", async () => {
    vi.mocked(loadActiveSession).mockResolvedValue({
      authMethods: [],
      factors: {
        user: { id: "user-123" },
        password: { verifiedAt: {} },
      },
      expirationDate: new Date(),
      emailVerified: true,
      metadata: { [EMAIL_VERIFIED_SESSION_METADATA_KEY]: new Uint8Array([1]) },
    } as never);

    await expect(checkAuthenticationLevel(AuthLevel.MFA_CHANGE_REQUIRED)).resolves.toBeDefined();
  });

  it.each([
    undefined,
    {},
    { other: new Uint8Array([1]) },
    {
      [EMAIL_VERIFIED_SESSION_METADATA_KEY]: new Uint8Array([0]),
    },
  ])("blocks initial enrollment without valid session email verification %j", async (metadata) => {
    vi.mocked(loadActiveSession).mockResolvedValue({
      authMethods: [AuthenticationMethodType.PASSWORD],
      factors: {
        user: { id: "user-123" },
        password: { verifiedAt: {} },
      },
      expirationDate: new Date(),
      emailVerified: true,
      requestId: "req-123",
      metadata,
    } as never);

    await expect(checkAuthenticationLevel(AuthLevel.MFA_CHANGE_REQUIRED)).rejects.toThrow(
      "NEXT_REDIRECT"
    );
    expect(mockRedirect).toHaveBeenCalledWith("/register/incomplete?requestId=req-123");
  });

  it("still requires a password when session email verification exists", async () => {
    vi.mocked(loadActiveSession).mockResolvedValue({
      authMethods: [],
      factors: { user: { id: "user-123" } },
      expirationDate: new Date(),
      emailVerified: true,
      metadata: { [EMAIL_VERIFIED_SESSION_METADATA_KEY]: new Uint8Array([1]) },
    } as never);

    await expect(checkAuthenticationLevel(AuthLevel.MFA_CHANGE_REQUIRED)).rejects.toThrow(
      "NEXT_REDIRECT"
    );
    expect(mockRedirect).toHaveBeenCalledWith("/");
  });

  it("rejects an expired session even with session email verification", async () => {
    vi.mocked(timestampDate).mockReturnValue(new Date(Date.now() - 10_000));
    vi.mocked(loadActiveSession).mockResolvedValue({
      authMethods: [],
      factors: { user: { id: "user-123" }, password: { verifiedAt: {} } },
      expirationDate: new Date(),
      emailVerified: true,
      metadata: { [EMAIL_VERIFIED_SESSION_METADATA_KEY]: new Uint8Array([1]) },
    } as never);

    await expect(checkAuthenticationLevel(AuthLevel.MFA_CHANGE_REQUIRED)).rejects.toThrow(
      "NEXT_REDIRECT"
    );
    expect(mockRedirect).toHaveBeenCalledWith("/");
  });

  it("requires strong MFA after a strong factor is registered", async () => {
    vi.mocked(loadActiveSession).mockResolvedValue({
      authMethods: [AuthenticationMethodType.TOTP],
      factors: {
        user: { id: "user-123" },
        password: { verifiedAt: {} },
      },
      expirationDate: new Date(),
      emailVerified: true,
    } as never);

    await expect(checkAuthenticationLevel(AuthLevel.MFA_CHANGE_REQUIRED)).rejects.toThrow(
      "NEXT_REDIRECT"
    );
    expect(mockRedirect).toHaveBeenCalledWith("/mfa/set/verify");
  });

  it("requires fresh strong MFA re-verification before MFA changes when the existing check is stale", async () => {
    const staleVerifiedAt = {};
    vi.mocked(timestampDate).mockImplementation((timestamp) =>
      timestamp === staleVerifiedAt
        ? new Date(Date.now() - RECENT_STRONG_MFA_MAX_AGE_MS - 1_000)
        : new Date(Date.now() + 10_000)
    );
    vi.mocked(loadActiveSession).mockResolvedValue({
      authMethods: [AuthenticationMethodType.TOTP],
      factors: {
        user: { id: "user-123" },
        password: { verifiedAt: {} },
        totp: { verifiedAt: staleVerifiedAt },
      },
      expirationDate: new Date(),
      emailVerified: true,
      requestId: "oidc_123",
    } as never);

    await expect(checkAuthenticationLevel(AuthLevel.MFA_CHANGE_REQUIRED)).rejects.toThrow(
      "NEXT_REDIRECT"
    );
    expect(mockRedirect).toHaveBeenCalledWith("/mfa/set/verify?requestId=oidc_123");
  });

  it("allows MFA changes after strong MFA verification", async () => {
    vi.mocked(loadActiveSession).mockResolvedValue({
      authMethods: [AuthenticationMethodType.TOTP],
      factors: {
        user: { id: "user-123" },
        password: { verifiedAt: {} },
        totp: { verifiedAt: {} },
      },
      expirationDate: new Date(),
      emailVerified: true,
    } as never);

    await expect(checkAuthenticationLevel(AuthLevel.MFA_CHANGE_REQUIRED)).resolves.toBeDefined();
  });

  it("passes strong-mfa level", async () => {
    vi.mocked(loadActiveSession).mockResolvedValue({
      factors: {
        user: { id: "user-123" },
        password: { verifiedAt: {} },
        totp: { verifiedAt: {} },
      },
      expirationDate: new Date(Date.now()),
      emailVerified: true,
    } as never);

    const result = await checkAuthenticationLevel(AuthLevel.MFA_REQUIRED);

    expect(result).not.toBe(null);
  });
});
