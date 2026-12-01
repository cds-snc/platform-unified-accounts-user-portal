import { cookies, headers } from "next/headers";
import { verifyHCaptchaToken } from "@gcforms/hcaptcha/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getCaptchaSiteKey, verifyFormCaptcha } from "./hcaptcha";

vi.mock("next/headers", () => ({ cookies: vi.fn(), headers: vi.fn() }));
vi.mock("@gcforms/hcaptcha/server", () => ({ verifyHCaptchaToken: vi.fn() }));

describe("verifyFormCaptcha", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("PR_REVIEW", "false");
    vi.stubEnv("HCAPTCHA_SITE_KEY", "site-key");
    vi.stubEnv("HCAPTCHA_SECRET", "secret");
    vi.mocked(verifyHCaptchaToken).mockResolvedValue({ verified: true, score: 0.5 });
  });

  afterEach(() => vi.unstubAllEnvs());

  it.each([
    ["111.111.111.111, 222.222.222.222", "222.222.222.222"],
    ["2001:db8::1", "2001:db8::1"],
    [null, undefined],
    [" ", undefined],
    ["not-an-ip", undefined],
    ["111.111.111.111, invalid", undefined],
  ])("validates the last forwarded value in %s", async (forwardedFor, remoteIp) => {
    vi.mocked(headers).mockResolvedValue({ get: () => forwardedFor } as never);

    await expect(verifyFormCaptcha("token")).resolves.toEqual({ verified: true, score: 0.5 });
    expect(verifyHCaptchaToken).toHaveBeenCalledWith("token", {
      secret: "secret",
      siteKey: "site-key",
      remoteIp,
      maxAllowedScore: 0.79,
      logger: expect.any(Object),
    });
  });

  it("does not read headers when the site key is absent", async () => {
    vi.stubEnv("HCAPTCHA_SITE_KEY", "");

    await verifyFormCaptcha("token");

    expect(headers).not.toHaveBeenCalled();
  });

  it("uses the failing key for rendering and verification only in PR review", async () => {
    vi.stubEnv("PR_REVIEW", "true");
    vi.stubEnv("HCAPTCHA_SITE_KEY_FAIL", "fail-site-key");
    vi.mocked(cookies).mockResolvedValue({ get: () => ({ value: "fail" }) } as never);
    vi.mocked(headers).mockResolvedValue({ get: () => "111.111.111.111" } as never);

    await expect(getCaptchaSiteKey()).resolves.toBe("fail-site-key");
    await verifyFormCaptcha("bot-token");

    expect(verifyHCaptchaToken).toHaveBeenCalledWith(
      "bot-token",
      expect.objectContaining({ siteKey: "fail-site-key", secret: "secret" })
    );
  });

  it.each([undefined, "false", "TRUE"])("ignores selection when PR_REVIEW is %s", async (mode) => {
    vi.stubEnv("PR_REVIEW", mode);
    vi.stubEnv("HCAPTCHA_SITE_KEY_FAIL", "fail-site-key");

    await expect(getCaptchaSiteKey()).resolves.toBe("site-key");

    expect(cookies).not.toHaveBeenCalled();
  });

  it.each([undefined, "pass", "other"])(
    "uses the normal PR key for cookie value %s",
    async (value) => {
      vi.stubEnv("PR_REVIEW", "true");
      vi.stubEnv("HCAPTCHA_SITE_KEY_FAIL", "fail-site-key");
      vi.mocked(cookies).mockResolvedValue({ get: () => (value ? { value } : undefined) } as never);

      await expect(getCaptchaSiteKey()).resolves.toBe("site-key");
    }
  );

  it("uses the normal key if no failing key is configured", async () => {
    vi.stubEnv("PR_REVIEW", "true");
    vi.stubEnv("HCAPTCHA_SITE_KEY_FAIL", "");

    await expect(getCaptchaSiteKey()).resolves.toBe("site-key");

    expect(cookies).not.toHaveBeenCalled();
  });
});
