import { cookies } from "next/headers";

import { SITES } from "@root/constants/site-config";
import { getAppHostname, isValidAppHost } from "@lib/server/host";

import "server-only";

export async function shouldCheckCaptcha(): Promise<boolean> {
  if (process.env.NODE_ENV === "development") return false;

  // fail-safe: if APP_HOST is missing or malformed, keep hCaptcha enabled rather than allowing a bypass
  if (!isValidAppHost()) return true;

  const hostname = getAppHostname();
  const isStaging = hostname === new URL(SITES.authStaging.baseUrl).hostname;
  const isPrReview =
    process.env.PR_REVIEW === "true" && hostname.endsWith(".lambda-url.ca-central-1.on.aws");

  // Production, unknown hosts, and unflagged Lambda deployments all get verification
  if (!isStaging && !isPrReview) return true;

  // Only on staging/PR, the cookie opts this browser session into hCaptcha verification
  return (await cookies()).get("hcaptcha-test")?.value === "on";
}
