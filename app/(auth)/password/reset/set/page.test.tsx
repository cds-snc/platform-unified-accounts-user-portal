import { redirect } from "next/navigation";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AuthLevel, checkAuthenticationLevel } from "@lib/server/route-protection";
import { getPasswordComplexitySettings } from "@lib/zitadel";
import { AuthPanel } from "@components/auth/AuthPanel";

import { PasswordReset } from "../components/PasswordReset";

import Page from "./page";

vi.mock("next/navigation", () => ({
  redirect: vi.fn(),
}));

vi.mock("@lib/server/route-protection", () => ({
  AuthLevel: {
    MFA_REQUIRED_NO_PASSWORD: "mfa_required_no_password",
  },
  checkAuthenticationLevel: vi.fn(),
}));

vi.mock("@lib/zitadel", () => ({
  getPasswordComplexitySettings: vi.fn(),
}));

vi.mock("@lib/logger", () => ({
  logMessage: { error: vi.fn() },
}));

vi.mock("@components/auth/AuthPanel", () => ({
  AuthPanel: vi.fn(({ children }: { children: React.ReactNode }) => <div>{children}</div>),
}));

vi.mock("../components/PasswordReset", () => ({
  PasswordReset: vi.fn(() => <div>password-reset-form</div>),
}));

const PageParams = {
  searchParams: Promise.resolve({ requestId: "request_12345" }),
};

describe("password/reset/set page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getPasswordComplexitySettings).mockResolvedValue({} as never);
    vi.mocked(redirect).mockImplementation(() => {
      throw new Error("NEXT_REDIRECT");
    });
  });

  it("renders the reset form inside the auth panel without a description", async () => {
    const view = await Page(PageParams);
    render(view);

    expect(screen.getByText("password-reset-form")).toBeInTheDocument();
    expect(checkAuthenticationLevel).toHaveBeenCalledWith(
      AuthLevel.MFA_REQUIRED_NO_PASSWORD,
      "request_12345"
    );
    expect(AuthPanel).toHaveBeenCalledWith(
      expect.objectContaining({
        titleI18nKey: "password:reset.title",
        descriptionI18nKey: "none",
      }),
      undefined
    );
    expect(PasswordReset).toHaveBeenCalledWith(
      expect.objectContaining({
        passwordComplexitySettings: {},
        requestId: "request_12345",
      }),
      undefined
    );
    expect(redirect).not.toHaveBeenCalled();
  });

  it("redirects when password complexity settings are unavailable", async () => {
    vi.mocked(getPasswordComplexitySettings).mockResolvedValue(undefined);

    await expect(Page(PageParams)).rejects.toThrow("NEXT_REDIRECT");

    expect(redirect).toHaveBeenCalledWith("/password/reset?requestId=request_12345");
    expect(PasswordReset).not.toHaveBeenCalled();
  });
});
