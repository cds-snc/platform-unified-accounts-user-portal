/*--------------------------------------------*
 * Framework and Third-Party
 *--------------------------------------------*/
import { useState } from "react";
import { isRedirectError } from "next/dist/client/components/redirect-error";
import { useHCaptcha } from "@gcforms/hcaptcha/client";
import { PasswordComplexitySettings } from "@zitadel/proto/zitadel/settings/v2/password_settings_pb";

import { getSafeErrorMessageFromKey } from "@lib/safeErrorMessage";
/*--------------------------------------------*
 * Internal Aliases
 *--------------------------------------------*/
import { validateAccount } from "@lib/validation/validationSchemas";
import { useTranslation } from "@i18n/client";
import { PasswordValidationForm } from "@components/auth/password-validation/PasswordValidationForm";
import { Alert, ErrorStatus } from "@components/ui/form";
import { CaptchaFail } from "@components/ui/form-captcha/CaptchaFail";

/*--------------------------------------------*
 * Parent Relative
 *--------------------------------------------*/
import { registerUser } from "../../actions";

export function SetRegisterPasswordForm({
  passwordComplexitySettings,
  email,
  firstname,
  lastname,
  inviteCode,
  requestId,
  siteKey,
  captchaEnabled = true,
}: {
  siteKey: string;
  captchaEnabled?: boolean;
  passwordComplexitySettings: PasswordComplexitySettings;
  email: string;
  firstname: string;
  lastname: string;
  requestId?: string;
  inviteCode?: string;
}) {
  const { t } = useTranslation(["password", "register"]);

  const [error, setError] = useState("");
  const { captcha, execute, reset } = useHCaptcha({ siteKey, enabled: captchaEnabled });

  const successCallback = async ({ password }: { password: string }) => {
    // Validate account data again to be safe
    const validateAccountData = await validateAccount({ firstname, lastname, email } as {
      [k: string]: FormDataEntryValue;
    });
    if (!validateAccountData.success) {
      setError("password:create.missingOrInvalidData.title");
      return;
    }

    try {
      const captchaResult = captchaEnabled
        ? await execute()
        : { verified: true as const, token: "" };
      if (!captchaResult.verified) {
        setError("captchaFailed");
        return;
      }

      const response = await registerUser({
        captchaToken: captchaResult.token,
        email,
        firstName: firstname,
        lastName: lastname,
        password,
        requestId,
        inviteCode,
      });

      /*****
       * End region
       */

      if (response?.error) {
        setError(response.error);
        return;
      }
    } catch (submissionError) {
      // Avoid flashing the below error if this is a redirect error
      if (isRedirectError(submissionError)) {
        throw submissionError;
      }

      setError("register:errors.couldNotRegisterUser");
    } finally {
      reset();
    }
  };

  if (error === "captchaFailed") {
    return <CaptchaFail metaTitle={t("register:password.title")} />;
  }

  return (
    <>
      {captcha}
      {error && (
        <Alert type={ErrorStatus.ERROR}>
          {getSafeErrorMessageFromKey({
            errorKey: error,
            fallbackKey: "register:errors.couldNotRegisterUser",
            allowedErrorKeys: [
              "password:create.missingOrInvalidData.title",
              "register:errors.couldNotCreateUser",
              "register:errors.couldNotCreateSession",
              "register:errors.couldNotRegisterUser",
            ],
            t,
          })}
        </Alert>
      )}
      <PasswordValidationForm
        passwordComplexitySettings={passwordComplexitySettings}
        successCallback={successCallback}
      />
    </>
  );
}
