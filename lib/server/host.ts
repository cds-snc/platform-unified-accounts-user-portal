// A single hostname with an optional port, e.g. "auth.cdssandbox.xyz" or "localhost:3002"
const APP_HOST_PATTERN = /^[a-z0-9.-]+(?::\d+)?$/;

export function normalizeHost(rawHost: string): string {
  return (
    rawHost
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, "")
      .split("/")[0]
      .replace(/:\d+$/, "") || ""
  );
}

/**
 * The single host this deployment serves, read from APP_HOST.
 * Build URLs and WebAuthn domains from this value, never from request headers.
 *
 * @throws Error if APP_HOST is not a single host
 */
export function getAppHost(): string {
  const appHost = process.env.APP_HOST?.trim().toLowerCase() ?? "";

  if (!APP_HOST_PATTERN.test(appHost)) {
    throw new Error(`APP_HOST must be a single host, e.g. auth.cdssandbox.xyz: "${appHost}"`);
  }

  return appHost;
}

export function getAppHostname(): string {
  return normalizeHost(getAppHost());
}

export function getAppOrigin(): string {
  const protocol = getAppHostname() === "localhost" ? "http" : "https";

  return `${protocol}://${getAppHost()}`;
}
