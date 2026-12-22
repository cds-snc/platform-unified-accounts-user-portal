"use client";

/*--------------------------------------------*
 * Framework and Third-Party
 *--------------------------------------------*/
import { useActionState } from "react";
import Link from "next/link";

/*--------------------------------------------*
 * Internal Aliases
 *--------------------------------------------*/
import { getSafeErrorMessageFromKey } from "@lib/safeErrorMessage";
import type { VerifyNextStep } from "@lib/validation/validationSchemas";
import { I18n, useTranslation } from "@i18n";
import { UserAvatar } from "@components/account/user-avatar";
import { useSiteConfig } from "@components/contexts/SiteConfigContext";
import { BackButton } from "@components/ui/button/BackButton";
import { SubmitButtonAction } from "@components/ui/button/SubmitButton";
import { Alert, ErrorStatus } from "@components/ui/form";
import { CodeEntry } from "@components/ui/form/CodeEntry";
import { ErrorSummary } from "@components/ui/form/ErrorSummary";

import { FormState, handleOTPFormSubmit } from "../actions";

export function LoginTOTP({
  loginName,
  requestId,
  displayName,
  nextStep,
}: {
  loginName?: string;
  requestId?: string;
  displayName?: string;
  nextStep?: VerifyNextStep;
}) {
  const { t } = useTranslation("otp");
  const { getSiteLink } = useSiteConfig();
  const supportLink = getSiteLink("support");

  const localFormAction = async (_: FormState, formData?: FormData) => {
    const enteredCode = (formData?.get("code") as string) ?? "";
    const result = await handleOTPFormSubmit({ code: enteredCode, requestId, nextStep });

    return result;
  };

  const [state, formAction, isPending] = useActionState(localFormAction, {
    validationErrors: undefined,
    errorKey: undefined,
    formData: {
      code: "",
    },
  });

  const validationErrors = state.validationErrors?.map(({ fieldKey, errorKey }) => ({
    fieldKey,
    fieldValue: t(errorKey),
  }));

  return (
    <>
      {!isPending && state.errorKey && (
        <div className="py-4" data-testid="error">
          <Alert type={ErrorStatus.ERROR} focussable>
            {getSafeErrorMessageFromKey({
              errorKey: state.errorKey,
              fallbackKey: "set.genericError",
              allowedErrorKeys: ["set.invalidCode", "set.invalidCodeLength", "set.genericError"],
              t,
            })}
          </Alert>
        </div>
      )}

      <ErrorSummary id="errorSummary" validationErrors={validationErrors} />

      <UserAvatar loginName={loginName} displayName={displayName} showDropdown={false} />

      <div className="w-full">
        <form id="totp" action={formAction} noValidate>
          <CodeEntry state={{ ...state, validationErrors }} code={""} className="mt-8" />
          <div className="mt-6 flex items-center gap-4">
            <BackButton />
            <SubmitButtonAction dataTestId="totp-submit">
              <I18n i18nKey="verify:submit" />
            </SubmitButtonAction>
          </div>
        </form>

        <div className="mt-8 flex items-center gap-4">
          {supportLink && (
            <Link href={supportLink} prefetch={false}>
              <I18n i18nKey="verify:help" />
            </Link>
          )}
        </div>
      </div>
    </>
  );
}
