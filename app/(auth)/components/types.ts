import type { Cookie } from "@lib/cookies";

// Client-safe view of a session cookie. Never add `token` or other secrets here:
// this is serialized into the page payload and readable by browser JavaScript.
export type SessionSummary = Pick<Cookie, "id" | "loginName">;
