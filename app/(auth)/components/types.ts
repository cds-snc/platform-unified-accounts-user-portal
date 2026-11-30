import type { Cookie } from "@lib/cookies";

export type SessionSummary = Pick<Cookie, "id" | "loginName">;
