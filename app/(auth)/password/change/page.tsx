/*--------------------------------------------*
 * Framework and Third-Party
 *--------------------------------------------*/

import { redirect } from "next/navigation";

/*--------------------------------------------*
 * Internal Aliases
 *--------------------------------------------*/
import { logMessage } from "@lib/logger";
import {
  AuthLevel,
  checkAuthenticationLevel,
  hasRecentStrongMFA,
} from "@lib/server/route-protection";
import { buildUrlWithRequestId } from "@lib/utils";
import { SearchParams } from "@lib/utils";
import { getPasswordComplexitySettings } from "@lib/zitadel";
import { AuthPanel } from "@components/auth/AuthPanel";

/*--------------------------------------------*
 * Local Relative
 *--------------------------------------------*/
import { ChangePasswordForm } from "./components/ChangePasswordForm";

export default async function Page(props: { searchParams: Promise<SearchParams> }) {
  const { requestId } = await props.searchParams;
  const session = await checkAuthenticationLevel(AuthLevel.PASSWORD_REQUIRED, requestId);

  if (!hasRecentStrongMFA(session)) {
    redirect(buildUrlWithRequestId("/password/change/verify", requestId));
  }

  const passwordComplexitySettings = await getPasswordComplexitySettings();

  if (!passwordComplexitySettings) {
    logMessage.debug({
      message: "Password change page missing required session context",
      hasPasswordComplexitySettings: !!passwordComplexitySettings,
    });
    throw new Error(
      "Missing Password Complexity Settings for Password Change page.  Check Zitadel configuration"
    );
  }

  return (
    <AuthPanel
      titleI18nKey="password:change.title"
      descriptionI18nKey="password:change.description"
    >
      <ChangePasswordForm
        passwordComplexitySettings={passwordComplexitySettings}
        requestId={requestId}
      />
    </AuthPanel>
  );
}
