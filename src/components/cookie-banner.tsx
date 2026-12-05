"use client";

import { useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import {
  COOKIE_CONSENT_OPEN_EVENT,
  readCookieConsent,
  writeCookieConsent,
  type CookieConsentChoice,
} from "@/lib/cookie-consent";

const CONSENT_CHANGED_EVENT = "jdd:cookie-consent-changed";
let forceOpen = false;

function subscribe(callback: () => void) {
  const onOpen = () => {
    forceOpen = true;
    callback();
  };
  const onChange = () => callback();
  window.addEventListener(COOKIE_CONSENT_OPEN_EVENT, onOpen);
  window.addEventListener(CONSENT_CHANGED_EVENT, onChange);
  return () => {
    window.removeEventListener(COOKIE_CONSENT_OPEN_EVENT, onOpen);
    window.removeEventListener(CONSENT_CHANGED_EVENT, onChange);
  };
}

function getClientSnapshot(): boolean {
  if (forceOpen) return true;
  return readCookieConsent() === null;
}

function getServerSnapshot(): boolean {
  return false;
}

/** Displays a first-visit cookie notice and lets visitors save or update their preference. */
export function CookieBanner() {
  const pathname = usePathname();
  const shouldShow = useSyncExternalStore(subscribe, getClientSnapshot, getServerSnapshot);

  if (!shouldShow || (pathname?.startsWith("/admin") && !forceOpen)) {
    return null;
  }

  function handleChoice(choice: CookieConsentChoice) {
    forceOpen = false;
    writeCookieConsent(choice);
    window.dispatchEvent(new Event(CONSENT_CHANGED_EVENT));
  }

  return (
    <aside className="cookie-banner" role="dialog" aria-modal="false" aria-labelledby="cookie-banner-title">
      <div className="cookie-banner-copy">
        <div className="eyebrow">Cookies &amp; privacy</div>
        <h2 id="cookie-banner-title" className="serif">A quiet note on cookies</h2>
        <p>
          We use essential cookies and browser storage to remember your theme, support heart reactions, and keep owner sign-in secure.
        </p>
      </div>
      <div className="cookie-banner-actions">
        <button className="button-secondary button-small" type="button" onClick={() => handleChoice("essential")}>
          Essential only
        </button>
        <button className="button button-small" type="button" onClick={() => handleChoice("accepted")}>
          Accept all
        </button>
      </div>
    </aside>
  );
}
