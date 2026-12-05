import { describe, expect, it } from "vitest";
import { parseCookieConsent } from "./cookie-consent";

describe("parseCookieConsent", () => {
  it("returns accepted or essential when the cookie is present", () => {
    expect(parseCookieConsent("foo=bar; jdd-cookie-consent=accepted; baz=1")).toBe("accepted");
    expect(parseCookieConsent("jdd-cookie-consent=essential")).toBe("essential");
  });

  it("returns null when the cookie is missing or has an unexpected value", () => {
    expect(parseCookieConsent("")).toBeNull();
    expect(parseCookieConsent("other=accepted")).toBeNull();
    expect(parseCookieConsent("jdd-cookie-consent=unknown")).toBeNull();
  });
});
