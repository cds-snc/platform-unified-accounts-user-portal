/*--------------------------------------------*
 * Framework and Third-Party
 *--------------------------------------------*/

import { redirect } from "next/navigation";
import { AuthenticationMethodType } from "@zitadel/proto/zitadel/user/v2/user_service_pb";

/*--------------------------------------------*
 * Internal Aliases
 *--------------------------------------------*/
import { AuthLevel, checkAuthenticationLevel } from "@lib/server/route-protection";
import { buildUrlWithRequestId, type SearchParams } from "@lib/utils";
import { AuthPanel } from "@components/auth/AuthPanel";
import { StrongFactorSelection } from "@components/mfa/StrongFactorSelection";

export default async function Page(props: { searchParams: Promise<SearchParams> }) {
  const { requestId } = await props.searchParams;

  const session = await checkAuthenticationLevel(AuthLevel.PASSWORD_REQUIRED, requestId);

  const canUseTotp = session.authMethods?.includes(AuthenticationMethodType.TOTP) ?? false;
  const canUseU2F = session.authMethods?.includes(AuthenticationMethodType.U2F) ?? false;

  if (!canUseTotp && !canUseU2F) {
    redirect(buildUrlWithRequestId("/mfa/set", requestId));
  }

  return (
    <AuthPanel titleI18nKey="mfa:verify.title" descriptionI18nKey="mfa:verify.description">
      <StrongFactorSelection
        canUseTotp={canUseTotp}
        canUseU2F={canUseU2F}
        totpUrl="/mfa/set/verify/time-based"
        u2fUrl="/mfa/set/verify/u2f"
        requestId={requestId}
      />
    </AuthPanel>
  );
}
