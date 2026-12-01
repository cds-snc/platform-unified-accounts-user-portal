import { expect, type Request } from "@playwright/test";

import { test } from "./utils/fixtures";
import { getRandomEmail, getRandomPassword, getRequiredEnv } from "./utils/utils";
import { createUserInvitation, getZitadelAccessToken } from "./utils/zitadel";

const isBotSubmission = (request: Request) =>
  request.method() === "POST" &&
  Boolean(request.headers()["next-action"]) &&
  Boolean(request.postData()?.includes("30000000-aaaa-bbbb-cccc-000000000003"));

test.describe("PR hCaptcha rejection UI", () => {
  test.skip(process.env.HCAPTCHA_FAILURE_TESTS !== "true", "Requires a PR review deployment");

  test.beforeEach(async ({ context }) => {
    await context.addCookies([
      {
        name: "pr-hcaptcha",
        value: "fail",
        url: new URL("/", getRequiredEnv("PORTAL_URL")).href,
        httpOnly: true,
        sameSite: "Lax",
      },
    ]);
  });

  test("shows an error and stays on the password step when registration is rejected", async ({
    page,
    trackUserForCleanup,
  }) => {
    const portalUrl = getRequiredEnv("PORTAL_URL");
    const idpUrl = getRequiredEnv("IDP_URL");
    const accessToken = await getZitadelAccessToken(
      getRequiredEnv("ZITADEL_SERVICE_ACCOUNT_KEY"),
      idpUrl
    );
    const email = getRandomEmail(getRequiredEnv("REGISTER_EMAIL"));
    trackUserForCleanup(email, accessToken, idpUrl);
    const inviteCode = await createUserInvitation(
      email,
      accessToken,
      idpUrl,
      getRequiredEnv("ZITADEL_ORGANIZATION_ID")
    );
    const registrationUrl = new URL(`${portalUrl.replace(/\/$/, "")}/register`);
    registrationUrl.searchParams.set(
      "invite",
      Buffer.from(JSON.stringify({ inviteCode, inviteEmail: email })).toString("base64")
    );

    await page.goto(registrationUrl.href);
    await page.getByTestId("acceptTOU-button").click();
    await page.locator("#register-form #firstname").fill("Integration");
    await page.locator("#register-form #lastname").fill("Test");
    await expect(page.locator("#register-form #email")).toHaveValue(email);
    await page.locator("#register-form button[type='submit']").click();

    const password = getRandomPassword();
    await page.locator("#password-form #password").fill(password);
    await page.locator("#password-form #confirmPassword").fill(password);
    const responsePromise = page.waitForResponse((response) => isBotSubmission(response.request()));
    await page.locator("#password-form button[type='submit']").click();
    expect((await responsePromise).ok()).toBe(true);

    await expect(page.getByTestId("alert")).toContainText(
      "Could not create user. Please contact support for more information."
    );
    await expect(page).toHaveURL(/\/register\/password(?:\?|$)/);
    await expect(page.locator("#password-form")).toBeVisible();
    await expect(page.locator("#verify-form")).toHaveCount(0);
  });

  test("shows an error instead of the reset-link confirmation when password reset is rejected", async ({
    page,
  }) => {
    const resetUrl = new URL(`${getRequiredEnv("PORTAL_URL").replace(/\/$/, "")}/password/reset`);
    await page.goto(resetUrl.href);
    await page
      .getByTestId("forgot-password-username")
      .fill(getRandomEmail(getRequiredEnv("REGISTER_EMAIL")));

    const responsePromise = page.waitForResponse((response) => isBotSubmission(response.request()));
    await page.getByTestId("forgot-password-continue").click();
    expect((await responsePromise).ok()).toBe(true);

    await expect(page.locator("#cognitoErrors")).toContainText("There's a problem with our site");
    await expect(page).toHaveURL(/\/password\/reset(?:\?|$)/);
    await expect(page.getByTestId("forgot-password-username")).toBeVisible();
    await expect(page.getByTestId("password-reset-sent")).toHaveCount(0);
  });
});
