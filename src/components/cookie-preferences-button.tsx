"use client";

import { requestOpenCookieConsent } from "@/lib/cookie-consent";

/** Opens the cookie consent banner so visitors can update their preference. */
export function CookiePreferencesButton() {
  return (
    <button className="footer-link-button" type="button" onClick={requestOpenCookieConsent}>
      Cookie preferences
    </button>
  );
}
