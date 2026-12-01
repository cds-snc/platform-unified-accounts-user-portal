import { afterEach, describe, expect, test, vi } from "vitest";

import { getAppHostname, getAppOrigin, isValidAppHost } from "./host";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("isValidAppHost", () => {
  test.each([
    " Auth.CDSSandbox.xyz ",
    "localhost:3002",
    "127.0.0.1:3002",
    "[::1]:3002",
    "abc123.lambda-url.ca-central-1.on.aws",
  ])("accepts APP_HOST %j", (appHost) => {
    vi.stubEnv("APP_HOST", appHost);
    expect(isValidAppHost()).toBe(true);
  });

  test.each([
    undefined,
    "",
    "auth.cdssandbox.xyz,forms-staging.cdssandbox.xyz",
    "https://auth.cdssandbox.xyz",
    "auth.cdssandbox.xyz/path",
    "user@auth.cdssandbox.xyz",
    "..",
    "-",
    ".auth.cdssandbox.xyz",
    "auth.cdssandbox.xyz.",
    "auth..cdssandbox.xyz",
    "-auth.cdssandbox.xyz",
    "auth-.cdssandbox.xyz",
    "auth_portal.cdssandbox.xyz",
    `${"a".repeat(64)}.cdssandbox.xyz`,
    "localhost:",
    "localhost:99999",
    "999.0.0.1",
    "[::1",
  ])("rejects APP_HOST %j", (appHost) => {
    vi.stubEnv("APP_HOST", appHost);
    expect(isValidAppHost()).toBe(false);
  });
});

describe("getAppHostname and getAppOrigin", () => {
  test.each([
    ["auth.cdssandbox.xyz", "auth.cdssandbox.xyz", "https://auth.cdssandbox.xyz"],
    [
      "abc123.lambda-url.ca-central-1.on.aws",
      "abc123.lambda-url.ca-central-1.on.aws",
      "https://abc123.lambda-url.ca-central-1.on.aws",
    ],
    ["localhost:3002", "localhost", "http://localhost:3002"],
    ["127.0.0.1:3002", "127.0.0.1", "http://127.0.0.1:3002"],
    ["127.0.0.1", "127.0.0.1", "http://127.0.0.1"],
    ["[::1]:3002", "[::1]", "http://[::1]:3002"],
  ])("derives from APP_HOST %s", (appHost, hostname, origin) => {
    vi.stubEnv("APP_HOST", appHost);
    expect(getAppHostname()).toBe(hostname);
    expect(getAppOrigin()).toBe(origin);
  });
});
