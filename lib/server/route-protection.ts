/*--------------------------------------------*
 * Framework and Third-Party
 *--------------------------------------------*/
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { timestampDate } from "@zitadel/client";
import { Session } from "@zitadel/proto/zitadel/session/v2/session_pb";
import { AuthenticationMethodType } from "@zitadel/proto/zitadel/user/v2/user_service_pb";

/*--------------------------------------------*
 * Internal Aliases
 *--------------------------------------------*/
import { logMessage } from "@lib/logger";
import { loadActiveSession, SessionWithAuthData } from "@lib/session";
import { buildUrlWithRequestId } from "@lib/utils";

import { EMAIL_VERIFIED_SESSION_METADATA_KEY } from "./session";
/**
 * Authentication levels for route protection
 */
export const AuthLevel = {
  BASIC_SESSION: "basic_session", // Session cookie must exist and not expired
  PASSWORD_REQUIRED: "password_required", // Password factor verified
  MFA_CHANGE_REQUIRED: "mfa_change_required", // Password, plus strong MFA after initial enrollment
  MFA_REQUIRED: "mfa_required", // Password + strong MFA (TOTP or U2F only)
  MFA_REQUIRED_NO_PASSWORD: "mfa_no_password", // MFA (TOTP, U2F) but password not verified. Used during password reset
} as const;

export type AuthLevel = (typeof AuthLevel)[keyof typeof AuthLevel];

/**
 * Safe wrapper around loadMostRecentSession that returns null instead of throwing
 */
async function getActiveSessionFromCookies() {
  try {
    const session = await loadActiveSession();
    return session || null;
  } catch (error) {
    logMessage.debug({
      error,
      message: "Failed to get session from cookies",
    });
    return null;
  }
}

/**
 * Check if session has required authentication factors
 */
export function checkSessionFactors(session: SessionWithAuthData | null) {
  if (!session) {
    return {
      hasUser: false,
      notExpired: false,
      passwordVerified: false,
      totpVerified: false,
      u2fVerified: false,
      emailVerified: false,
    };
  }

  const hasUser = !!session.factors?.user?.id;
  const notExpired = session.expirationDate
    ? timestampDate(session.expirationDate).getTime() > new Date().getTime()
    : false;

  const passwordVerified = !!session.factors?.password?.verifiedAt;
  const totpVerified = !!session.factors?.totp?.verifiedAt;
  const u2fVerified = !!session.factors?.webAuthN?.verifiedAt;

  const emailVerified = session.emailVerified;

  return {
    hasUser,
    notExpired,
    passwordVerified,
    totpVerified,
    u2fVerified,
    emailVerified,
  };
}

/**
 * Check if session has strong MFA (TOTP or U2F)
 */
export function hasStrongMFA(session: SessionWithAuthData | null): boolean {
  if (!session) return false;
  const factors = checkSessionFactors(session);
  return factors.totpVerified || factors.u2fVerified;
}

export const RECENT_STRONG_MFA_MAX_AGE_MS = 5 * 60 * 1000;

export const MFA_CLOCK_SKEW_TOLERANCE_MS = 60 * 1000;

export function hasRecentStrongMFA(
  session: Pick<Session, "factors"> | null | undefined,
  maxAgeMs: number = RECENT_STRONG_MFA_MAX_AGE_MS
): boolean {
  if (!session) return false;

  const verifiedAtTimes = [session.factors?.totp?.verifiedAt, session.factors?.webAuthN?.verifiedAt]
    .filter((verifiedAt) => verifiedAt !== undefined)
    .map((verifiedAt) => timestampDate(verifiedAt).getTime());

  if (verifiedAtTimes.length === 0) return false;

  const ageMs = Date.now() - Math.max(...verifiedAtTimes);
  return ageMs >= -MFA_CLOCK_SKEW_TOLERANCE_MS && ageMs <= maxAgeMs;
}

type SetupProtectionSession = {
  authMethods?: AuthenticationMethodType[];
  factors?: Session["factors"];
};

/**
 * Users who already configured a strong MFA factor must have recently re-verified it before adding more MFA methods.
 */
export function requiresStrongMfaSetupVerification(
  session: SetupProtectionSession | null | undefined
): boolean {
  if (!session) {
    return false;
  }

  const hasConfiguredStrongMFA =
    session.authMethods?.some(
      (method) =>
        method === AuthenticationMethodType.TOTP || method === AuthenticationMethodType.U2F
    ) ?? false;

  if (!hasConfiguredStrongMFA) {
    return false;
  }

  return !hasRecentStrongMFA(session);
}

/**
 * Users without a configured strong MFA factor and without email verified in session require email verification.
 */
export function requiresEmailVerificationInSession(session: SessionWithAuthData): boolean {
  const hasConfiguredStrongMFA =
    session.authMethods?.some(
      (method) =>
        method === AuthenticationMethodType.TOTP || method === AuthenticationMethodType.U2F
    ) ?? false;
  const hasEmailVerifiedInSession =
    session.metadata?.[EMAIL_VERIFIED_SESSION_METADATA_KEY]?.[0] === 1;
  return !hasConfiguredStrongMFA && !hasEmailVerifiedInSession;
}

/**
 * Check if authentication level is satisfied
 */
export async function checkAuthenticationLevel(
  requiredLevel: AuthLevel,
  requestId?: string,
  options: { requireEmailVerified?: boolean; session?: SessionWithAuthData } = {}
): Promise<SessionWithAuthData> {
  // Default for email verified to be true
  const { requireEmailVerified = true, session = await getActiveSessionFromCookies() } = options;

  const headerList = await headers();
  const pathname = headerList.get("x-current-path");
  logMessage.debug(
    `[Authentication Level] Checking page level authentication for ${pathname} with ${requiredLevel}`
  );

  // Get requestId from session cookie as backup in case it was not passed in
  const requestIdRef = requestId || session?.requestId;

  if (!session) {
    // No session detected redirecting
    redirect(buildUrlWithRequestId("/", requestIdRef));
  }

  // For password and MFA checks, verify session factors
  const factors = checkSessionFactors(session);

  if (!factors.hasUser || !factors.notExpired) {
    logMessage.debug(
      `[Authentication Level] Required: ${requiredLevel}, Reason: ${factors.hasUser ? "Session expired" : "No user in session"}, Redirecting: "/"`
    );

    redirect(buildUrlWithRequestId("/", requestIdRef));
  }

  if (requireEmailVerified && !factors.emailVerified) {
    logMessage.debug(
      `[Authentication Level] Required: ${requiredLevel}, Reason: Email not verified, Redirecting: "/register/verify"`
    );

    redirect(buildUrlWithRequestId("/register/verify", requestIdRef));
  }

  switch (requiredLevel) {
    case AuthLevel.BASIC_SESSION: {
      if (!session) {
        logMessage.debug(
          `[Authentication Level] Required: ${requiredLevel}, Reason: No session found, Redirecting: "/"`
        );
        redirect(buildUrlWithRequestId("/", requestIdRef));
      }
      return session;
    }
    // Password required check
    case AuthLevel.PASSWORD_REQUIRED: {
      if (!factors.passwordVerified) {
        logMessage.debug(
          `[Authentication Level] Required: ${requiredLevel}, Reason: Password not verified, Redirecting: "/"`
        );

        redirect(buildUrlWithRequestId("/", requestIdRef));
      }
      return session;
    }
    // Initial enrollment requires session email proof. Existing strong MFA must be verified if it exists.
    case AuthLevel.MFA_CHANGE_REQUIRED: {
      if (!factors.passwordVerified) {
        logMessage.debug(
          `[Authentication Level] Required: ${requiredLevel}, Reason: Password not verified, Redirecting: "/"`
        );

        redirect(buildUrlWithRequestId("/", requestIdRef));
      }
      if (requiresStrongMfaSetupVerification(session)) {
        logMessage.debug(
          `[Authentication Level] Required: ${requiredLevel}, Reason: Existing strong MFA not recently verified, Redirecting: "/mfa/set/verify"`
        );

        redirect(buildUrlWithRequestId("/mfa/set/verify", requestIdRef));
      }
      if (requiresEmailVerificationInSession(session)) {
        logMessage.debug(
          `[Authentication Level] Required: ${requiredLevel}, Reason: Email not verified in session, Redirecting: "/register/incomplete"`
        );
        redirect(buildUrlWithRequestId("/register/incomplete", requestIdRef));
      }
      return session;
    }

    // Strong MFA required check
    case AuthLevel.MFA_REQUIRED: {
      if (!factors.passwordVerified) {
        logMessage.debug(
          `[Authentication Level] Required: ${requiredLevel}, Reason: Password not verified, Redirecting: "/"`
        );

        redirect(buildUrlWithRequestId("/", requestIdRef));
      }
      if (!hasStrongMFA(session)) {
        logMessage.debug(
          `[Authentication Level] Required: ${requiredLevel}, Reason: Strong MFA not verified, Redirecting: "/mfa"`
        );

        redirect(buildUrlWithRequestId("/mfa", requestIdRef));
      }
      return session;
    }
    // Any MFA required check
    case AuthLevel.MFA_REQUIRED_NO_PASSWORD: {
      if (!hasStrongMFA(session)) {
        logMessage.debug(
          `[Authentication Level] Required: ${requiredLevel}, Reason: MFA not verified, Redirecting: "/password/reset/verify"`
        );

        redirect(buildUrlWithRequestId("/password/reset/verify", requestIdRef));
      }

      return session;
    }
    default: {
      logMessage.error(
        `[Authentication Level] Required: ${requiredLevel}, Reason: Unknown auth level requested, Redirecting: "/"`
      );
      redirect(buildUrlWithRequestId("/", requestIdRef));
    }
  }
}
