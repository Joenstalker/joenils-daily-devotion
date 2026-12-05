export const COOKIE_CONSENT_NAME = "jdd-cookie-consent";
export const COOKIE_CONSENT_OPEN_EVENT = "jdd:open-cookie-consent";

export type CookieConsentChoice = "accepted" | "essential";

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

/** Parses the stored cookie consent value from a document.cookie string. */
export function parseCookieConsent(cookieString: string): CookieConsentChoice | null {
  if (!cookieString) return null;
  for (const part of cookieString.split(";")) {
    const [rawName, ...rest] = part.trim().split("=");
    if (rawName !== COOKIE_CONSENT_NAME) continue;
    const value = decodeURIComponent(rest.join("="));
    if (value === "accepted" || value === "essential") return value;
  }
  return null;
}

/** Reads the visitor's cookie consent choice in the browser. */
export function readCookieConsent(): CookieConsentChoice | null {
  if (typeof document === "undefined") return null;
  return parseCookieConsent(document.cookie);
}

/** Persists the visitor's cookie consent choice for one year. */
export function writeCookieConsent(choice: CookieConsentChoice): void {
  if (typeof document === "undefined") return;
  const secure = typeof window !== "undefined" && window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${COOKIE_CONSENT_NAME}=${choice}; Path=/; Max-Age=${ONE_YEAR_SECONDS}; SameSite=Lax${secure}`;
}

/** Requests the cookie banner to open so the visitor can update preferences. */
export function requestOpenCookieConsent(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(COOKIE_CONSENT_OPEN_EVENT));
}
