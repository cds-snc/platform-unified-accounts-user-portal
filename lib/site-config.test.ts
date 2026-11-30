import { afterEach, describe, expect, it, vi } from "vitest";

import { ZITADEL_ORGANIZATION } from "@root/constants/config";

import { SiteConfigService } from "./site-config";

describe("site-config", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each(["forms-staging.cdssandbox.xyz", "attacker.example"])(
    "throws for %s since it has no exact site match",
    async (host) => {
      vi.stubEnv("APP_HOST", host);
      const mocked = await SiteConfigService.getInstance();
      expect(() => mocked.requestHost()).toThrow(`No site configured for host: ${host}`);
    }
  );

  it("falls back to authStaging for unmatched hosts in PR review", async () => {
    vi.stubEnv("PR_REVIEW", "true");
    vi.stubEnv("APP_HOST", "abc123.lambda-url.ca-central-1.on.aws");
    const mocked = await SiteConfigService.getInstance();
    expect(mocked.requestHost()).toBe("authStaging");
  });

  it("falls back to dev for unmatched hosts in development", async () => {
    vi.stubEnv("APP_HOST", "127.0.0.1");
    const mocked = await SiteConfigService.getInstance();
    vi.stubEnv("NODE_ENV", "development");
    expect(mocked.requestHost()).toBe("dev");
  });
  it("classifies localhost hosts as dev", async () => {
    vi.stubEnv("APP_HOST", "localhost");
    const mocked = await SiteConfigService.getInstance();
    expect(mocked.requestHost()).toBe("dev");
  });

  it("classifies auth-staging hosts as staging", async () => {
    vi.stubEnv("APP_HOST", "auth.cdssandbox.xyz");
    const mocked = await SiteConfigService.getInstance();
    expect(mocked.requestHost()).toBe("authStaging");
  });

  it("resolves dev baseUrl from localhost host", async () => {
    vi.stubEnv("APP_HOST", "localhost:3002");
    const mocked = await SiteConfigService.getInstance();
    const config = mocked.resolve();
    expect(config).toEqual({
      id: "dev",
      baseUrl: "http://localhost:3002",
      zitadelOrganizationId: ZITADEL_ORGANIZATION,
    });
  });

  it("resolves auth-staging baseUrl from auth-staging host", async () => {
    vi.stubEnv("APP_HOST", "auth.cdssandbox.xyz");
    const mocked = await SiteConfigService.getInstance();
    const config = mocked.resolve();
    expect(config).toEqual({
      id: "authStaging",
      baseUrl: "https://auth.cdssandbox.xyz",
      zitadelOrganizationId: ZITADEL_ORGANIZATION,
    });
  });

  it("builds links with the configured base path", async () => {
    vi.stubEnv("APP_HOST", "auth.cdssandbox.xyz");
    vi.stubEnv("NEXT_PUBLIC_BASE_PATH", "/auth");
    const mocked = await SiteConfigService.getInstance();

    expect(mocked.getSiteLink("/contact-us")).toBe("https://auth.cdssandbox.xyz/auth/contact-us");
  });
});
