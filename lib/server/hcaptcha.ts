import { headers } from "next/headers";
import { verifyHCaptchaToken } from "@gcforms/hcaptcha/server";
import { isIP } from "node:net";

import { logMessage } from "@lib/logger";
import { shouldCheckCaptcha } from "@lib/utils/shouldCheckCaptcha";

import "server-only";

const HCAPTCHA_MAX_ALLOWED_SCORE = 0.79;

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
  if (!(await shouldCheckCaptcha())) {
    return { verified: true as const };
  }

  return verifyHCaptchaToken(token, {
    // Temporary Testing - Public hCAPTCHA test keys that always return a failed score:
    secret: "0x0000000000000000000000000000000000000000",
    siteKey: "30000000-ffff-ffff-ffff-000000000003",
    // secret: process.env.HCAPTCHA_SECRET,
    // siteKey: process.env.HCAPTCHA_SITE_KEY,
    remoteIp: process.env.HCAPTCHA_SITE_KEY ? await getClientIp() : undefined,
    maxAllowedScore: HCAPTCHA_MAX_ALLOWED_SCORE,
    logger: {
      info: (message) => logMessage.info(message),
      warn: (message) => logMessage.warn(message),
    },
  });
}
