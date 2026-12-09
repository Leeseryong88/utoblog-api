export const DISPLAY_NAME_LIMIT = 40;
// Keep these versions in sync with the membership creation rule.
export const TERMS_VERSION = "1.0";
export const PRIVACY_VERSION = "1.0";

export type RegistrationInput = {
  displayName: string;
  termsVersion: typeof TERMS_VERSION;
  privacyVersion: typeof PRIVACY_VERSION;
};

export function validDisplayName(name: string) {
  return name.trim().length > 0 && name.length <= DISPLAY_NAME_LIMIT && !/[\u0000-\u001f\u007f]/.test(name);
}

export function registrationInput(body: unknown): RegistrationInput | null {
  if (!body || typeof body !== "object") return null;
  const { displayName, termsVersion, privacyVersion } = body as Record<string, unknown>;
  if (typeof displayName !== "string" || !validDisplayName(displayName.trim())) return null;
  if (termsVersion !== TERMS_VERSION || privacyVersion !== PRIVACY_VERSION) return null;
  return { displayName: displayName.trim(), termsVersion, privacyVersion };
}
