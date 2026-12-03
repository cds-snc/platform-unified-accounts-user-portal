/**
 * Avoid running hCAPTCHA in local development.
 * Testing locally is possible but is not trivial but can be done by. Test on the PR env for instead.
 *
 * Local testing involves:
 * 1) Add the hCAPTCHA test and fail keys to .env (see hCAPTCHA docs)
 * 2) Add a new portal host mapped to localhost to your /etc/hosts file
 * 3) Configure the app to allow/trust this new host
 * 4) Hard code shouldCheckCaptcha to true
 * 5) Test a successful/pass hCAPTCHA as is. For a fail, hardcode the hCAPTCHA fail key in the hcaptcha lib
 * 6) Access the portal from the new host and test
 */
export const shouldCheckCaptcha = () => process.env.NODE_ENV !== "development";
