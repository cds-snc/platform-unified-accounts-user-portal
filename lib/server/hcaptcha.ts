import { cookies, headers } from "next/headers";
import { verifyHCaptchaToken } from "@gcforms/hcaptcha/server";
import { isIP } from "node:net";

import { logMessage } from "@lib/logger";

import "server-only";

const HCAPTCHA_MAX_ALLOWED_SCORE = 0.79;

export async function getCaptchaSiteKey(): Promise<string | undefined> {
  if (process.env.PR_REVIEW === "true" && process.env.HCAPTCHA_SITE_KEY_FAIL) {
    const requestCookies = await cookies();
    if (requestCookies.get("pr-hcaptcha")?.value === "fail") {
      return process.env.HCAPTCHA_SITE_KEY_FAIL;
    }
  }

  return process.env.HCAPTCHA_SITE_KEY;
}

async function getClientIp(): Promise<string | undefined> {
  const requestHeaders = await headers();
  /**
   * Only trust the last IP appended by the AWS load balancer; the application must not be directly reachable.
   * See https://docs.aws.amazon.com/elasticloadbalancing/latest/application/x-forwarded-headers.html#x-forwarded-for-append
   */
  const clientIp = requestHeaders.get("x-forwarded-for")?.split(",").at(-1)?.trim();

  return clientIp && isIP(clientIp) ? clientIp : undefined;
}

export async function verifyFormCaptcha(token: string) {
  const siteKey = await getCaptchaSiteKey();

  return verifyHCaptchaToken(token, {
    secret: process.env.HCAPTCHA_SECRET,
    siteKey,
    remoteIp: siteKey ? await getClientIp() : undefined,
    maxAllowedScore: HCAPTCHA_MAX_ALLOWED_SCORE,
    logger: {
      info: (message) => logMessage.info(message),
      warn: (message) => logMessage.warn(message),
    },
  });
}
