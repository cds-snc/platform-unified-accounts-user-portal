import { getAppOrigin } from "./server/host";

/**
 * Returns the Zitadel service url, falling back to the app origin when ZITADEL_API_URL is unset
 */
export async function getServiceUrl(): Promise<{
  serviceUrl: string;
}> {
  return { serviceUrl: process.env.ZITADEL_API_URL || getAppOrigin() };
}

export function constructUrl(path: string) {
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

  return new URL(`${basePath}${path}`, getAppOrigin());
}
