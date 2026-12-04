/*--------------------------------------------*
 * Framework and Third-Party
 *--------------------------------------------*/
import Link from "next/link";

/*--------------------------------------------*
 * Internal Aliases
 *--------------------------------------------*/
import { SearchParams } from "@lib/utils";
import { validateInvite } from "@lib/validation/validationSchemas";
import { isValidGovEmail } from "@lib/validation/validators";
import { I18n } from "@i18n";
import { AuthPanel } from "@components/auth/AuthPanel";

import ErrorComponent from "../error";

/*--------------------------------------------*
 * Local Relative
 *--------------------------------------------*/
import { RegisterForm } from "./components/RegisterForm";

export default async function Page(props: { searchParams: Promise<SearchParams> }) {
  const searchParams = await props.searchParams;
  const { requestId, invite } = searchParams;

  if (process.env.OPEN_REGISTRATION === "true") {
    return (
      <AuthPanel titleI18nKey="register:title" descriptionI18nKey="register:description">
        <RegisterForm requestId={requestId} />
      </AuthPanel>
    );
  }

  // check if invite passes validation

  const validationResult = await validateInvite(invite ?? "");
  if (!validationResult.success) {
    return (
      <AuthPanel
        titleI18nKey="register:closed.title"
        descriptionI18nKey="none"
        dataTestId="registration-closed"
      >
        <p className="mb-6">
          <I18n i18nKey="register:closed.description" />{" "}
          <Link href="/contact-us">
            <I18n i18nKey="register:closed.link" />
          </Link>
          .
        </p>
      </AuthPanel>
    );
  }

  const { inviteEmail, inviteCode } = validationResult.output;

  if (!inviteEmail || !isValidGovEmail(inviteEmail) || !inviteCode) {
    return <ErrorComponent error={{ name: "Service Error", message: "No Invite Found" }} />;
  }

  return (
    <AuthPanel titleI18nKey="register:title" descriptionI18nKey="register:description">
      <RegisterForm requestId={requestId} email={inviteEmail} inviteCode={inviteCode} />
    </AuthPanel>
  );
}
