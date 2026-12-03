import { headers } from "next/headers";
import { verifyHCaptchaToken } from "@gcforms/hcaptcha/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { verifyFormCaptcha } from "./hcaptcha";

vi.mock("next/headers", () => ({ headers: vi.fn() }));
vi.mock("@gcforms/hcaptcha/server", () => ({ verifyHCaptchaToken: vi.fn() }));

describe("verifyFormCaptcha", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("HCAPTCHA_SITE_KEY", "site-key");
    vi.stubEnv("HCAPTCHA_SECRET", "secret");
    vi.mocked(verifyHCaptchaToken).mockResolvedValue({ verified: true, score: 0.5 });
  });

  afterEach(() => vi.unstubAllEnvs());

  it("skips verification in development", async () => {
    vi.stubEnv("NODE_ENV", "development");

    await expect(verifyFormCaptcha("")).resolves.toEqual({ verified: true });
    expect(verifyHCaptchaToken).not.toHaveBeenCalled();
    expect(headers).not.toHaveBeenCalled();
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
