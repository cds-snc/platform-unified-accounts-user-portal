/*--------------------------------------------*
 * Framework and Third-Party
 *--------------------------------------------*/

/*--------------------------------------------*
 * Internal Aliases
 *--------------------------------------------*/
import { getAllSessions } from "@lib/cookies";
import { buildUrlWithRequestId, SearchParams } from "@lib/utils";
import { AuthPanel } from "@components/auth/AuthPanel";

/*--------------------------------------------*
 * Local Relative
 *--------------------------------------------*/
import { SignIn } from "./components/SignIn";
import type { SessionSummary } from "./components/types";

export default async function LoginPage(props: { searchParams: Promise<SearchParams> }) {
  const searchParams = await props.searchParams;
  const requestId = searchParams.requestId;

  const allPreviousSessions = await getAllSessions(false).then(
    (sessions) =>
      new Map<string, SessionSummary>(sessions.map(({ id, loginName }) => [id, { id, loginName }]))
  );

  const registerLink = buildUrlWithRequestId("/register/before-you-start", requestId);

  return (
    <AuthPanel titleI18nKey="start:title" descriptionI18nKey="none" requestId={requestId}>
      <SignIn requestId={requestId} registerLink={registerLink} allSessions={allPreviousSessions} />
    </AuthPanel>
  );
}
