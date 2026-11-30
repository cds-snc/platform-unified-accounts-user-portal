import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { constructUrl, getServiceUrl } from "./service-url";

describe("service-url", () => {
  beforeEach(() => {
    vi.stubEnv("APP_HOST", "auth.cdssandbox.xyz");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  test("prefers ZITADEL_API_URL for service requests", async () => {
    vi.stubEnv("ZITADEL_API_URL", "https://zitadel.internal");

    await expect(getServiceUrl()).resolves.toEqual({
      serviceUrl: "https://zitadel.internal",
    });
  });

  test("falls back to the APP_HOST origin when API URL is unset", async () => {
    vi.stubEnv("ZITADEL_API_URL", "");

    await expect(getServiceUrl()).resolves.toEqual({
      serviceUrl: "https://auth.cdssandbox.xyz",
    });
  });

  test("constructUrl builds from APP_HOST and the base path", () => {
    vi.stubEnv("NEXT_PUBLIC_BASE_PATH", "/auth");

    expect(constructUrl("/register/verify").toString()).toBe(
      "https://auth.cdssandbox.xyz/auth/register/verify"
    );
  });
});
