import { redirect } from "next/navigation";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { changePassword, verifyPassword } from "@lib/server/password";
import { hasRecentStrongMFA } from "@lib/server/route-protection";
import { validatePassword } from "@lib/validation/validationSchemas";

import { changePasswordFormAction } from "./action";

vi.mock("next/navigation", () => ({
  redirect: vi.fn(),
}));

vi.mock("@lib/actions/authenticated", () => ({
  AuthenticatedAction: (_options: unknown, action: (...args: never[]) => unknown) => {
    return (...args: unknown[]) =>
      action(
        { factors: { user: { id: "user-123", loginName: "person@canada.ca" } } } as never,
        ...(args as never[])
      );
  },
}));

vi.mock("@lib/server/password", () => ({
  changePassword: vi.fn(),
  verifyPassword: vi.fn(),
}));

vi.mock("@lib/server/route-protection", () => ({
  hasRecentStrongMFA: vi.fn(),
}));

vi.mock("@lib/validation/validationSchemas", () => ({
  validatePassword: vi.fn(),
}));

describe("changePasswordFormAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(validatePassword).mockResolvedValue({ success: true } as never);
    vi.mocked(redirect).mockImplementation(() => {
      throw new Error("NEXT_REDIRECT");
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("requires fresh strong MFA and does not change the password when it is stale", async () => {
    vi.mocked(hasRecentStrongMFA).mockReturnValue(false);

    await expect(changePasswordFormAction("NewPassword1!", "oidc_123")).rejects.toThrow(
      "NEXT_REDIRECT"
    );

    expect(redirect).toHaveBeenCalledWith("/password/change/verify?requestId=oidc_123");
    expect(changePassword).not.toHaveBeenCalled();
  });

  it("changes the password when strong MFA was verified recently", async () => {
    vi.mocked(hasRecentStrongMFA).mockReturnValue(true);
    vi.useFakeTimers();

    const pending = changePasswordFormAction("NewPassword1!");
    await vi.runAllTimersAsync();
    await pending;

    expect(changePassword).toHaveBeenCalledWith({ password: "NewPassword1!" });
    expect(verifyPassword).toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });
});
