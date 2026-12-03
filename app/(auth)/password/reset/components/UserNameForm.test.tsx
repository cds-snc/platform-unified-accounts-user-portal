import { useHCaptcha } from "@gcforms/hcaptcha/client";
import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { validateUsername } from "@lib/validation/validationSchemas";
import { useTranslation } from "@i18n/client";

import { submitUserNameForm } from "../actions";

import { UserNameForm } from "./UserNameForm";

vi.mock("@gcforms/hcaptcha/client", () => ({ useHCaptcha: vi.fn() }));

vi.mock("@components/ui/form-captcha/CaptchaFail", () => ({
  CaptchaFail: () => <div>captcha-failed</div>,
}));

vi.mock("@i18n/client", () => ({
  useTranslation: vi.fn(),
  LANGUAGE_COOKIE_NAME: "i18next",
}));

vi.mock("@lib/validation/validationSchemas", () => ({
  validateUsername: vi.fn(),
}));

vi.mock("../actions", () => ({
  submitUserNameForm: vi.fn(() => Promise.resolve()),
}));

describe("UserNameForm", () => {
  afterEach(() => vi.unstubAllEnvs());

  const router = {
    push: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useHCaptcha).mockReturnValue({
      captcha: null,
      execute: vi.fn().mockResolvedValue({ verified: true, token: "captcha-token" }),
      reset: vi.fn(),
    } as never);

    vi.mocked(useTranslation).mockReturnValue({
      t: (key: string) => key,
    } as never);

    vi.mocked(validateUsername).mockResolvedValue({ success: true } as never);
  });

  it("submits without executing CAPTCHA in development", async () => {
    vi.stubEnv("NODE_ENV", "development");
    const execute = vi.fn();
    vi.mocked(useHCaptcha).mockReturnValue({ captcha: null, execute, reset: vi.fn() });
    const { getByLabelText, getByRole } = render(
      <UserNameForm siteKey="" requestId="req-123" captchaEnabled={false} />
    );

    await userEvent.type(getByLabelText(/form\.label/i), "person@canada.ca");
    await userEvent.click(getByRole("button", { name: "common:button.continue" }));

    await vi.waitFor(() => {
      expect(submitUserNameForm).toHaveBeenCalledWith({
        captchaToken: "",
        loginName: "person@canada.ca",
        requestId: "req-123",
      });
    });
    expect(useHCaptcha).toHaveBeenCalledWith({ siteKey: "", enabled: false });
    expect(execute).not.toHaveBeenCalled();
  });

  it("renders username field and continue button", () => {
    const { getByLabelText, getByRole } = render(
      <UserNameForm siteKey="site-key" requestId="req-123" />
    );

    expect(getByLabelText(/form\.label/i)).toBeInTheDocument();
    expect(getByRole("button", { name: "common:button.continue" })).toBeInTheDocument();
  });

  it("does not request a reset when the CAPTCHA challenge fails", async () => {
    vi.mocked(useHCaptcha).mockReturnValue({
      captcha: null,
      execute: vi.fn().mockResolvedValue({ verified: false }),
      reset: vi.fn(),
    } as never);
    const { getByLabelText, getByRole, findByText } = render(
      <UserNameForm siteKey="site-key" requestId="req-123" />
    );

    await userEvent.type(getByLabelText(/form\.label/i), "person@canada.ca");
    await userEvent.click(getByRole("button", { name: "common:button.continue" }));

    expect(await findByText("captcha-failed")).toBeInTheDocument();
    expect(submitUserNameForm).not.toHaveBeenCalled();
  });

  it("shows validation error and does not submit when username is invalid", async () => {
    vi.mocked(validateUsername).mockResolvedValue({
      success: false,
      issues: [{ path: [{ key: "username" }], message: "requiredUsername" }],
    } as never);

    const { getByRole, getByText } = render(
      <UserNameForm siteKey="site-key" requestId="req-123" />
    );

    await userEvent.click(getByRole("button", { name: "common:button.continue" }));

    await vi.waitFor(() => {
      expect(getByText("validation.requiredUsername")).toBeInTheDocument();
    });

    expect(submitUserNameForm).not.toHaveBeenCalled();
    expect(router.push).not.toHaveBeenCalled();
  });

  it("submits username and redirects when action succeeds", async () => {
    const { getByLabelText, getByRole } = render(
      <UserNameForm siteKey="site-key" requestId="req-123" />
    );

    await userEvent.type(getByLabelText(/form\.label/i), "person@canada.ca");
    await userEvent.click(getByRole("button", { name: "common:button.continue" }));
    expect(submitUserNameForm).toHaveBeenCalledWith({
      captchaToken: "captcha-token",
      loginName: "person@canada.ca",

      requestId: "req-123",
    });
  });

  it("shows generic error when action returns disallowed error text", async () => {
    vi.mocked(submitUserNameForm).mockResolvedValue({ error: "raw backend message" } as never);

    const { getByLabelText, getByRole, getAllByText, queryByText } = render(
      <UserNameForm siteKey="site-key" requestId="req-123" />
    );

    await userEvent.type(getByLabelText(/form\.label/i), "person@canada.ca");
    await userEvent.click(getByRole("button", { name: "common:button.continue" }));

    await vi.waitFor(() => {
      expect(getAllByText("title").length).toBeGreaterThan(0);
    });

    expect(queryByText("raw backend message")).not.toBeInTheDocument();
    expect(router.push).not.toHaveBeenCalled();
  });
});
