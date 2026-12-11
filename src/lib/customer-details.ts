/**
 * Customer-detail rules shared by the server (src/backend/validation) and the
 * booking form, so both reject the same input with the same words.
 */
export const DETAIL_MESSAGES = {
  nameMissing: "Enter your name.",
  nameInvalid: "Please enter a valid name.",
  nameTooLong: "Name must be 100 characters or fewer.",
  emailMissing: "Enter your email address.",
  emailInvalid: "Please enter a valid email address.",
  emailTooLong: "Email must be 254 characters or fewer.",
} as const;

export const NAME_MAX_LENGTH = 100;
export const EMAIL_MAX_LENGTH = 254;

/** Any digit, in any script (0-9, ०-९, …). Names can't contain them. */
const DIGIT = /\p{Nd}/u;

export function nameHasDigit(name: string): boolean {
  return DIGIT.test(name);
}
