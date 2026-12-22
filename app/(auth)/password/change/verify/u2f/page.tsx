/*--------------------------------------------*
 * Framework and Third-Party
 *--------------------------------------------*/

import { redirect } from "next/navigation";
import { AuthenticationMethodType } from "@zitadel/proto/zitadel/user/v2/user_service_pb";

import { LoginU2F } from "@root/app/(auth)/u2f/components/LoginU2F";
/*--------------------------------------------*
 * Internal Aliases
 *--------------------------------------------*/
import { AuthLevel, checkAuthenticationLevel } from "@lib/server/route-protection";
import type { SearchParams } from "@lib/utils";
import { buildUrlWithRequestId } from "@lib/utils";
import { UserAvatar } from "@components/account/user-avatar";
import { AuthPanel } from "@components/auth/AuthPanel";

export default async function Page(props: { searchParams: Promise<SearchParams> }) {
  const { requestId } = await props.searchParams;

  const session = await checkAuthenticationLevel(AuthLevel.PASSWORD_REQUIRED, requestId);

  if (!session.authMethods?.includes(AuthenticationMethodType.U2F)) {
    redirect(buildUrlWithRequestId("/password/change", requestId));
  }

  return (
    <AuthPanel
      titleI18nKey="u2f:verify.title"
      descriptionI18nKey="none"
      imageSrc="/img/key-icon.png"
    >
      <UserAvatar
        loginName={session.factors?.user?.loginName}
        displayName={session.factors?.user?.displayName}
        showDropdown={false}
      />
      <div className="w-full">
        <LoginU2F requestId={requestId} nextStep="passwordChange" />
      </div>
    </AuthPanel>
  );
}
