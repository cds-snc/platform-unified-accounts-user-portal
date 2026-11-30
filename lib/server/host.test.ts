import { afterEach, describe, expect, test, vi } from "vitest";

import { getAppHost, getAppHostname, getAppOrigin } from "./host";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("getAppHost", () => {
  test.each([
    [" Auth.CDSSandbox.xyz ", "auth.cdssandbox.xyz"],
    ["localhost:3002", "localhost:3002"],
  ])("accepts APP_HOST %j", (appHost, expected) => {
    vi.stubEnv("APP_HOST", appHost);
    expect(getAppHost()).toBe(expected);
  });

  test.each([
    undefined,
    "",
    "auth.cdssandbox.xyz,forms-staging.cdssandbox.xyz",
    "https://auth.cdssandbox.xyz",
    "auth.cdssandbox.xyz/path",
  ])("rejects APP_HOST %j", (appHost) => {
    vi.stubEnv("APP_HOST", appHost);
    expect(() => getAppHost()).toThrow("APP_HOST must be a single host");
  });
});

describe("getAppHostname and getAppOrigin", () => {
  test.each([
    ["auth.cdssandbox.xyz", "auth.cdssandbox.xyz", "https://auth.cdssandbox.xyz"],
    ["localhost:3002", "localhost", "http://localhost:3002"],
  ])("derives from APP_HOST %s", (appHost, hostname, origin) => {
    vi.stubEnv("APP_HOST", appHost);
    expect(getAppHostname()).toBe(hostname);
    expect(getAppOrigin()).toBe(origin);
  });
});
