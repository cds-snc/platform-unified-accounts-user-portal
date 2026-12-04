import { cookies, headers } from "next/headers";
import { verifyHCaptchaToken } from "@gcforms/hcaptcha/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { verifyFormCaptcha } from "./hcaptcha";

vi.mock("next/headers", () => ({ cookies: vi.fn(), headers: vi.fn() }));
vi.mock("@gcforms/hcaptcha/server", () => ({ verifyHCaptchaToken: vi.fn() }));

describe("verifyFormCaptcha", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("APP_HOST", "session.canada.ca");
    vi.stubEnv("PR_REVIEW", "false");
    vi.stubEnv("HCAPTCHA_SITE_KEY", "site-key");
    vi.stubEnv("HCAPTCHA_SECRET", "secret");
    vi.mocked(verifyHCaptchaToken).mockResolvedValue({ verified: true, score: 0.5 });
  });

  afterEach(() => vi.unstubAllEnvs());

  it.each(["auth.cdssandbox.xyz", "pr123.lambda-url.ca-central-1.on.aws"])(
    "skips verification by default on %s",
    async (host) => {
      vi.stubEnv("APP_HOST", host);
      vi.stubEnv("PR_REVIEW", "true");
      vi.mocked(cookies).mockResolvedValue({ get: () => undefined } as never);

      await expect(verifyFormCaptcha("")).resolves.toEqual({ verified: true });
      expect(verifyHCaptchaToken).not.toHaveBeenCalled();
    }
  );

  it.each(["auth.cdssandbox.xyz", "pr123.lambda-url.ca-central-1.on.aws"])(
    "enables manual verification with the cookie on %s",
    async (host) => {
      vi.stubEnv("APP_HOST", host);
      vi.stubEnv("PR_REVIEW", "true");
      vi.mocked(cookies).mockResolvedValue({ get: () => ({ value: "on" }) } as never);
      vi.mocked(headers).mockResolvedValue({ get: () => "111.111.111.111" } as never);
      vi.mocked(verifyHCaptchaToken).mockResolvedValue({
        verified: false,
        reason: "missing-token",
      });

      await expect(verifyFormCaptcha("")).resolves.toEqual({
        verified: false,
        reason: "missing-token",
      });
      expect(verifyHCaptchaToken).toHaveBeenCalled();
    }
  );

  it.each(["session.canada.ca", "unknown.example", "", "auth.cdssandbox.xyz.attacker.example"])(
    "never bypasses verification on production or unrecognized host %s",
    async (host) => {
      vi.stubEnv("APP_HOST", host);
      vi.stubEnv("PR_REVIEW", "true");
      vi.mocked(headers).mockResolvedValue({ get: () => "111.111.111.111" } as never);
      vi.mocked(verifyHCaptchaToken).mockResolvedValue({
        verified: false,
        reason: "missing-token",
      });

      await expect(verifyFormCaptcha("")).resolves.toEqual({
        verified: false,
        reason: "missing-token",
      });
      expect(cookies).not.toHaveBeenCalled();
    }
  );

  it("skips verification in development", async () => {
    vi.stubEnv("NODE_ENV", "development");

    await expect(verifyFormCaptcha("")).resolves.toEqual({ verified: true });
    expect(verifyHCaptchaToken).not.toHaveBeenCalled();
    expect(headers).not.toHaveBeenCalled();
  });

  it.each([undefined, "off", "ON"])(
    "does not enable staging CAPTCHA for cookie %s",
    async (value) => {
      vi.stubEnv("APP_HOST", "auth.cdssandbox.xyz");
      vi.mocked(cookies).mockResolvedValue({
        get: () => (value === undefined ? undefined : { value }),
      } as never);

      await expect(verifyFormCaptcha("")).resolves.toEqual({ verified: true });
      expect(verifyHCaptchaToken).not.toHaveBeenCalled();
    }
  );

  it("does not bypass an unflagged Lambda deployment", async () => {
    vi.stubEnv("APP_HOST", "pr123.lambda-url.ca-central-1.on.aws");
    vi.mocked(headers).mockResolvedValue({ get: () => "111.111.111.111" } as never);

    await verifyFormCaptcha("token");

    expect(verifyHCaptchaToken).toHaveBeenCalled();
    expect(cookies).not.toHaveBeenCalled();
  });

  it.each(["production", "test"])(
    "still verifies and rejects missing tokens in %s",
    async (mode) => {
      vi.stubEnv("NODE_ENV", mode);
      vi.mocked(headers).mockResolvedValue({ get: () => "111.111.111.111" } as never);
      vi.mocked(verifyHCaptchaToken).mockResolvedValue({
        verified: false,
        reason: "missing-token",
      });

      await expect(verifyFormCaptcha("")).resolves.toEqual({
        verified: false,
        reason: "missing-token",
      });
      expect(verifyHCaptchaToken).toHaveBeenCalled();
    }
  );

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
});
