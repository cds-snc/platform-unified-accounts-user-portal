"use server";

/*--------------------------------------------*
 * Internal Aliases
 *--------------------------------------------*/
import { createFreshdeskTicket } from "@lib/freshdesk";
import { logMessage } from "@lib/logger";
import { verifyFormCaptcha } from "@lib/server/hcaptcha";
import { ContactUsIssueType, ISSUE_TYPE_I18N_KEYS } from "@lib/validation/contactUsIssueTypes";
import { validateContactForm } from "@lib/validation/validationSchemas";
import { serverTranslation } from "@i18n/server";
import { getCurrentLanguage, normalizeLocaleToSupportedLanguage } from "@i18n/utils";

type ContactFormCommand = {
  fullName: string;
  email: string;
  issueType: string;
  message: string;
  captchaToken: string;
  language: string;
};

export async function submitContactFormAction(
  command: ContactFormCommand
): Promise<{ success: true } | { error: string }> {
  const language = command.language
    ? normalizeLocaleToSupportedLanguage(command.language)
    : await getCurrentLanguage();
  const { t } = await serverTranslation("contact-us", { lang: language });
  const genericErrorResponse = {
    error: t("contact-us:errors.submitFailed"),
  };

  const validationResult = await validateContactForm(command);

  if (!validationResult.success) {
    logMessage.warn("Server side validation failed for contact form");
    return genericErrorResponse;
  }

  const { fullName, email, issueType, message } = validationResult.output;

  const captchaResult = await verifyFormCaptcha(command.captchaToken);

  if (!captchaResult.verified) {
    logMessage.warn("hCaptcha verification failed for contact form", {
      reason: captchaResult.reason,
    });
    return { error: "captchaFailed" };
  }

  const issueTypeLabel = t(ISSUE_TYPE_I18N_KEYS[issueType as ContactUsIssueType]);
  const description = `${t("issueTypeLabel")}: ${issueTypeLabel}\n\n${message}`;

  const result = await createFreshdeskTicket({
    fullName,
    email,
    message: description,
    language,
  });

  if ("error" in result) {
    logMessage.error("Failed to create Freshdesk ticket");
    return genericErrorResponse;
  }

  return { success: true };
}
