import { useHCaptcha } from "@gcforms/hcaptcha/client";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { validateAccount } from "@lib/validation/validationSchemas";
import { useTranslation } from "@i18n";

import { createTranslationStub } from "../../../../../test/helpers/client";
import { registerUser } from "../../actions";

import { SetRegisterPasswordForm } from "./SetRegisterPasswordForm";

vi.mock("@gcforms/hcaptcha/client", () => ({ useHCaptcha: vi.fn() }));

vi.mock("@components/ui/form-captcha/CaptchaFail", () => ({
  CaptchaFail: () => <div>captcha-failed</div>,
}));

vi.mock("@i18n/client", () => ({
  useTranslation: vi.fn(() => ({
    t: (key: string) => key,
  })),
  LANGUAGE_COOKIE_NAME: "i18next",
}));

vi.mock("@lib/validation/validationSchemas", () => ({
  validateAccount: vi.fn(),
}));

vi.mock("../../actions", () => ({
  registerUser: vi.fn(() => Promise.resolve()),
}));

vi.mock("../../context/RegistrationContext", () => ({
  useRegistration: vi.fn(),
}));

vi.mock("@components/auth/password-validation/PasswordValidationForm", () => ({
  PasswordValidationForm: ({
    successCallback,
  }: {
    successCallback: ({ password }: { password: string }) => Promise<void>;
  }) => (
    <button onClick={() => successCallback({ password: "P@ssw0rd" })} type="button">
      trigger-password-submit
    </button>
  ),
}));

describe("SetRegisterPasswordForm", () => {
  afterEach(() => vi.unstubAllEnvs());

  const baseProps = {
    siteKey: "site-key",
    passwordComplexitySettings: {} as never,
    email: "person@canada.ca",
    firstname: "Person",
    lastname: "Example",
    inviteCode: "invite-code",
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useHCaptcha).mockReturnValue({
      captcha: null,
      execute: vi.fn().mockResolvedValue({ verified: true, token: "captcha-token" }),
      reset: vi.fn(),
    } as never);

    vi.mocked(useTranslation).mockReturnValue(createTranslationStub() as never);

    vi.mocked(validateAccount).mockResolvedValue({
      success: true,
      output: {
        firstname: "Person",
        lastname: "Example",
        email: "person@canada.ca",
      },
    } as never);
  });

  it("submits without executing CAPTCHA in development", async () => {
    vi.stubEnv("NODE_ENV", "development");
    const execute = vi.fn();
    vi.mocked(useHCaptcha).mockReturnValue({ captcha: null, execute, reset: vi.fn() });
    render(<SetRegisterPasswordForm {...baseProps} siteKey="" captchaEnabled={false} />);

    await userEvent.click(screen.getByRole("button", { name: "trigger-password-submit" }));

    await waitFor(() => {
      expect(registerUser).toHaveBeenCalledWith(expect.objectContaining({ captchaToken: "" }));
    });
    expect(useHCaptcha).toHaveBeenCalledWith({ siteKey: "", enabled: false });
    expect(execute).not.toHaveBeenCalled();
  });

  it("registers user on successful submission", async () => {
    render(<SetRegisterPasswordForm {...baseProps} />);

    await userEvent.click(screen.getByRole("button", { name: "trigger-password-submit" }));

    expect(registerUser).toHaveBeenCalledWith({
      captchaToken: "captcha-token",
      email: "person@canada.ca",
      firstName: "Person",
      lastName: "Example",
      password: "P@ssw0rd",
      inviteCode: "invite-code",
    });
  });

  it("does not register when the CAPTCHA challenge fails", async () => {
    vi.mocked(useHCaptcha).mockReturnValue({
      captcha: null,
      execute: vi.fn().mockResolvedValue({ verified: false }),
      reset: vi.fn(),
    } as never);
    render(<SetRegisterPasswordForm {...baseProps} />);

    await userEvent.click(screen.getByRole("button", { name: "trigger-password-submit" }));

    expect(await screen.findByText("captcha-failed")).toBeInTheDocument();
    expect(registerUser).not.toHaveBeenCalled();
  });

  it("shows server returned error and does not redirect", async () => {
    vi.mocked(registerUser).mockResolvedValue({
      error: "register:errors.couldNotCreateUser",
    } as never);

    render(<SetRegisterPasswordForm {...baseProps} />);

    await userEvent.click(screen.getByRole("button", { name: "trigger-password-submit" }));

    await waitFor(() => {
      expect(screen.getByText("register:errors.couldNotCreateUser")).toBeInTheDocument();
    });
  });

  it("does not register when account validation fails", async () => {
    vi.mocked(validateAccount).mockResolvedValue({ success: false } as never);
    vi.mocked(registerUser).mockResolvedValue({
      error: "register:errors.couldNotCreateUser",
    } as never);

    render(<SetRegisterPasswordForm {...baseProps} />);

    await userEvent.click(screen.getByRole("button", { name: "trigger-password-submit" }));

    await waitFor(() => {
      expect(screen.getByText("password:create.missingOrInvalidData.title")).toBeInTheDocument();
    });
    expect(registerUser).not.toHaveBeenCalled();
  });

  it("uses a safe fallback instead of displaying unknown server errors", async () => {
    vi.mocked(registerUser).mockResolvedValue({ error: "raw backend details" });
    render(<SetRegisterPasswordForm {...baseProps} />);

    await userEvent.click(screen.getByRole("button", { name: "trigger-password-submit" }));

    expect(await screen.findByText("register:errors.couldNotRegisterUser")).toBeInTheDocument();
    expect(screen.queryByText("raw backend details")).not.toBeInTheDocument();
  });
});
