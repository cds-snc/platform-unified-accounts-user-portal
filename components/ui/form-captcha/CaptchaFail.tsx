"use client";
import { useEffect, useRef } from "react";

import { useTranslation } from "@i18n/client";

// Displayed when a suspicious user is dectected by hCaptcha.
export const CaptchaFail = ({ metaTitle }: { metaTitle?: string }) => {
  const { t } = useTranslation("hCaptcha");
  const headingRef = useRef<HTMLHeadingElement>(null);

  // Let AT know the page section has changed by updating the document title
  const metaPageTitle = `${t("failPage.title")}${metaTitle ? ` - ${metaTitle}` : ""}`;
  useEffect(() => {
    const previousTitle = document.title;
    document.title = metaPageTitle;
    return () => {
      if (document.title === metaPageTitle) {
        document.title = previousTitle;
      }
    };
  }, [metaPageTitle]);

  // Also focus the title since not all AT reliably announce changes to the document title
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <>
      <h2 ref={headingRef} tabIndex={-1}>
        {t("failPage.title")}
      </h2>
      <p className="mb-4">{t("failPage.helpOptions.title")}</p>
      <ul className="mb-4">
        <li>{t("failPage.helpOptions.item1")}</li>
        <li>{t("failPage.helpOptions.item2")}</li>
        <li>{t("failPage.helpOptions.item3")}</li>
      </ul>
      <p>{t("failPage.helpOptions.tryAgain")}</p>
    </>
  );
};
