/*--------------------------------------------*
 * Framework and Third-Party
 *--------------------------------------------*/
import * as v from "valibot";

import { CONTACT_US_ISSUE_TYPES } from "@lib/validation/contactUsIssueTypes";
/*--------------------------------------------*
 * Framework and Third-Party
 *--------------------------------------------*/
import {
  containsLowerCaseCharacter,
  containsNumber,
  containsSymbol,
  containsUpperCaseCharacter,
  isValidGovEmail,
} from "@lib/validation/validators";

const firstnameSchema = () => ({
  firstname: v.pipe(
    v.string(),
    v.trim(),
    v.minLength(1, "requiredFirstname"),
    v.maxLength(250, "maxLengthFirstname")
  ),
});

const lastnameSchema = () => ({
  lastname: v.pipe(
    v.string(),
    v.trim(),
    v.minLength(1, "requiredLastname"),
    v.maxLength(250, "maxLengthLastname")
  ),
});

const govEmailValidation = (min = 1) =>
  v.pipe(
    v.string(),
    v.toLowerCase(),
    v.trim(),
    v.minLength(min, "requiredEmail"),
    v.maxLength(254, "maxLength"),
    v.check((input) => isValidGovEmail(input), "validGovEmail")
  );

const usernameSchema = (min = 1) => ({
  username: govEmailValidation(min),
});

const emailSchema = (min = 1) => ({
  email: govEmailValidation(min),
});

// Password restrictions from Zitadel password settings
export const passwordSchema = ({
  minLength,
  requiresLowercase,
  requiresNumber,
  requiresSymbol,
  requiresUppercase,
}: {
  minLength?: number;
  requiresLowercase?: boolean;
  requiresNumber?: boolean;
  requiresSymbol?: boolean;
  requiresUppercase?: boolean;
}) => ({
  password: v.pipe(
    v.string(),
    v.trim(),
    v.minLength(1, "requiredPassword"),
    v.check((password) => !minLength || password.length >= minLength, "minLength"),
    v.maxLength(50, "maxLength"),
    v.check(
      (password) => !requiresLowercase || containsLowerCaseCharacter(password),
      "hasLowercase"
    ),
    v.check(
      (password) => !requiresUppercase || containsUpperCaseCharacter(password),
      "hasUppercase"
    ),
    v.check((password) => !requiresNumber || containsNumber(password), "hasNumber"),
    v.check((password) => !requiresSymbol || containsSymbol(password), "hasSymbol")
  ),
});

export const confirmPasswordSchema = () => ({
  confirmPassword: v.pipe(
    v.string(),
    v.trim(),
    v.minLength(1, "requiredConfirmPassword"),
    v.maxLength(50, "maxLength")
  ),
});

export const codeSchema = (min = 1, max = 10) => ({
  code: v.pipe(v.string(), v.trim(), v.minLength(min, "required"), v.maxLength(max, "maxLength")),
});

const requestIdSchema = () => ({
  requestId: v.optional(v.pipe(v.string(), v.trim(), v.maxLength(200, "maxLength"))),
});

export const VERIFY_NEXT_STEPS = ["passwordChange", "mfaSetup"] as const;
export type VerifyNextStep = (typeof VERIFY_NEXT_STEPS)[number];

const verifyNextStepSchema = () => ({
  nextStep: v.optional(v.picklist(VERIFY_NEXT_STEPS)),
});

export const validateVerifyNextStep = (nextStep: unknown) => {
  return v.safeParse(verifyNextStepSchema().nextStep, nextStep, { abortPipeEarly: true });
};

export const resetPasswordLinkSchema = v.object({
  userId: v.pipe(v.string(), v.minLength(1)),
  expiry: v.pipe(v.number(), v.safeInteger()),
  passwordChanged: v.pipe(v.string(), v.regex(/^(?:none|-?\d+\.\d+)$/)),
  ...requestIdSchema(),
});

export const resetPasswordRequestSchema = v.object({
  loginName: govEmailValidation(),
  expiry: v.pipe(v.number(), v.safeInteger()),
  ...requestIdSchema(),
});

export const resetPasswordLinkTokenSchema = v.strictTuple([
  v.pipe(v.string(), v.regex(/^[A-Za-z0-9_-]+$/)),
  v.pipe(v.string(), v.regex(/^[A-Za-z0-9_-]{43}$/)),
]);

const sessionIdSchema = () => ({
  sessionId: v.pipe(
    v.string(),
    v.trim(),
    v.minLength(1, "required"),
    v.maxLength(200, "maxLength")
  ),
});

const totpCodeSchema = () => ({
  code: v.pipe(v.string(), v.trim(), v.regex(/^\d{6}$/, "invalidCodeLength")),
});

const u2fIdSchema = () => ({
  u2fId: v.pipe(v.string(), v.trim(), v.minLength(1, "required"), v.maxLength(200, "maxLength")),
});

const publicKeyCredentialAssertionDataSchema = v.object({
  id: v.pipe(v.string(), v.minLength(1, "required"), v.maxLength(1400, "maxLength")),
  rawId: v.pipe(v.string(), v.minLength(1, "required"), v.maxLength(1400, "maxLength")),
  type: v.literal("public-key"),
  response: v.object({
    authenticatorData: v.pipe(
      v.string(),
      v.minLength(1, "required"),
      v.maxLength(11000, "maxLength")
    ),
    clientDataJSON: v.pipe(v.string(), v.minLength(1, "required"), v.maxLength(2000, "maxLength")),
    signature: v.pipe(v.string(), v.minLength(1, "required"), v.maxLength(1400, "maxLength")),
    userHandle: v.pipe(v.string(), v.maxLength(200, "maxLength")),
  }),
});

export type PublicKeyCredentialAssertionData = v.InferOutput<
  typeof publicKeyCredentialAssertionDataSchema
>;

// Shared "composed" validation functions using the above schemas

export const validateAccount = async (formEntries: { [k: string]: FormDataEntryValue }) => {
  const formValidationSchema = v.pipe(
    v.object({
      ...firstnameSchema(),
      ...lastnameSchema(),
      ...emailSchema(),
    })
  );
  return v.safeParse(formValidationSchema, formEntries, { abortPipeEarly: true });
};

export const validateAccountWithPassword = async (formEntries: {
  [k: string]: FormDataEntryValue;
}) => {
  const formValidationSchema = v.pipe(
    v.object({
      ...firstnameSchema(),
      ...lastnameSchema(),
      ...emailSchema(),
      ...passwordSchema({}),
    })
  );
  return v.safeParse(formValidationSchema, formEntries, { abortPipeEarly: true });
};

export const validateUsername = async (formEntries: { [k: string]: FormDataEntryValue }) => {
  const formValidationSchema = v.pipe(
    v.object({
      ...usernameSchema(),
    })
  );
  return v.safeParse(formValidationSchema, formEntries, { abortPipeEarly: true });
};

export const validateUsernameAndPassword = async (formEntries: {
  [k: string]: FormDataEntryValue;
}) => {
  const formValidationSchema = v.pipe(
    v.object({
      ...usernameSchema(),
      ...passwordSchema({}),
      ...requestIdSchema(),
    })
  );
  return v.safeParse(formValidationSchema, formEntries, { abortPipeEarly: true });
};

export const validateCode = async (
  formEntries: { [k: string]: FormDataEntryValue },
  min = 1,
  max = 10
) => {
  const formValidationSchema = v.pipe(
    v.object({
      ...codeSchema(min, max),
    })
  );
  return v.safeParse(formValidationSchema, formEntries, { abortPipeEarly: true });
};

export const validatePassword = async (formEntries: { [k: string]: FormDataEntryValue }) => {
  const formValidationSchema = v.pipe(
    v.object({
      ...passwordSchema({}),
    })
  );
  return v.safeParse(formValidationSchema, formEntries, { abortPipeEarly: true });
};

export const validateTotpCode = async (formEntries: { [k: string]: FormDataEntryValue }) => {
  const formValidationSchema = v.pipe(
    v.object({
      ...totpCodeSchema(),
    })
  );
  return v.safeParse(formValidationSchema, formEntries, { abortPipeEarly: true });
};

export const validatePersonalDetails = async (formEntries: { [k: string]: FormDataEntryValue }) => {
  const formValidationSchema = v.pipe(
    v.object({
      ...firstnameSchema(),
      ...lastnameSchema(),
    })
  );
  return v.safeParse(formValidationSchema, formEntries, { abortPipeEarly: true });
};

export const validateRequestId = (requestId: unknown) => {
  return v.safeParse(requestIdSchema().requestId, requestId, { abortPipeEarly: true });
};

export const validateSessionId = (sessionId: unknown) => {
  return v.safeParse(sessionIdSchema().sessionId, sessionId, { abortPipeEarly: true });
};

export const validateU2fId = (u2fId: unknown) => {
  return v.safeParse(u2fIdSchema().u2fId, u2fId, { abortPipeEarly: true });
};

export const validateU2FLoginCommand = (command: unknown) => {
  const schema = v.object({
    ...requestIdSchema(),
    publicKeyCredential: publicKeyCredentialAssertionDataSchema,
    completeFlow: v.optional(v.boolean()),
    ...verifyNextStepSchema(),
  });
  return v.safeParse(schema, command, { abortPipeEarly: true });
};

export const validateVerifyU2FCommand = (command: unknown) => {
  const schema = v.object({
    u2fId: u2fIdSchema().u2fId,
    passkeyName: v.optional(v.pipe(v.string(), v.maxLength(200, "maxLength"))),
    publicKeyCredential: v.object({
      id: v.pipe(v.string(), v.minLength(1, "required"), v.maxLength(1400, "maxLength")),
      rawId: v.pipe(v.string(), v.minLength(1, "required"), v.maxLength(1400, "maxLength")),
      type: v.literal("public-key"),
      response: v.object({
        attestationObject: v.pipe(
          v.string(),
          v.minLength(1, "required"),
          v.maxLength(11000, "maxLength")
        ),
        clientDataJSON: v.pipe(
          v.string(),
          v.minLength(1, "required"),
          v.maxLength(2000, "maxLength")
        ),
      }),
    }),
    sessionId: sessionIdSchema().sessionId,
  });
  return v.safeParse(schema, command, { abortPipeEarly: true });
};

export const validateContactForm = async (formEntries: { [k: string]: FormDataEntryValue }) => {
  const formValidationSchema = v.object({
    fullName: v.pipe(
      v.string(),
      v.trim(),
      v.minLength(1, "requiredFullName"),
      v.maxLength(250, "maxLengthFullName")
    ),
    email: v.pipe(
      v.string(),
      v.trim(),
      v.minLength(1, "requiredEmail"),
      v.maxLength(254, "maxLengthEmail"),
      v.email("invalidEmail")
    ),
    issueType: v.pipe(
      v.string(),
      v.trim(),
      v.minLength(1, "requiredIssueType"),
      v.picklist(CONTACT_US_ISSUE_TYPES, "invalidIssueType")
    ),
    message: v.pipe(
      v.string(),
      v.trim(),
      v.minLength(1, "requiredMessage"),
      v.maxLength(2000, "maxLengthMessage")
    ),
  });

  return v.safeParse(formValidationSchema, formEntries, { abortPipeEarly: true });
};

export const validateInvite = async (rawInvite: string) => {
  const inviteValidationSchema = v.pipe(
    v.string(),
    v.trim(),
    v.minLength(1, "required"),
    v.base64(),
    v.transform((input) => {
      try {
        const decodedString = Buffer.from(input, "base64").toString("utf8");
        return JSON.parse(decodedString);
      } catch {
        throw new Error("Failed to parse decoded string into JSON.");
      }
    }),
    v.object({
      inviteEmail: govEmailValidation(1),
      inviteCode: v.pipe(
        v.string(),
        v.trim(),
        v.minLength(3, "required"),
        v.maxLength(7, "maxLength")
      ),
    })
  );

  return v.safeParse(inviteValidationSchema, rawInvite, { abortPipeEarly: true });
};
