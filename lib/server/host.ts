const LOOPBACK_HOSTNAMES = new Set(["localhost", "127.0.0.1", "[::1]"]);
const DNS_LABEL_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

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

// APP_HOST is the single host this deployment serves, e.g. "auth.cdssandbox.xyz" or "localhost:3002"
function readAppHost(): string {
  return process.env.APP_HOST?.trim().toLowerCase() ?? "";
}

function parseAppHost(): URL {
  return new URL(`http://${readAppHost()}`);
}

/**
 * Checks that APP_HOST is a single valid host with an optional port.
 */
export function isValidAppHost(): boolean {
  const appHost = readAppHost();
  const url = URL.parse(`http://${appHost}`);

  if (!url || url.host !== appHost) {
    return false;
  }

  // IPv6 addresses are validated by the URL parser
  if (url.hostname.startsWith("[")) {
    return true;
  }

  return (
    url.hostname.length <= 253 &&
    url.hostname.split(".").every((label) => DNS_LABEL_PATTERN.test(label))
  );
}

export function getAppHost(): string {
  return parseAppHost().host;
}

export function getAppHostname(): string {
  return parseAppHost().hostname;
}

export function getAppOrigin(): string {
  const { host, hostname } = parseAppHost();
  const protocol = LOOPBACK_HOSTNAMES.has(hostname) ? "http" : "https";

  return `${protocol}://${host}`;
}
