import { describe, expect, it } from "vitest";
import { REGEXP_ONLY_DIGITS } from "input-otp";
import {
  isCompleteTotpCode,
  normalizeTotpCode,
} from "../src/lib/auth/totp-code";

/**
 * Guards the boundary the login and settings OTP fields enforce before a value
 * can be submitted. The pattern is the same one passed to `OTPInput`, so these
 * assertions describe the real field behaviour, not a copy of it.
 */
const pattern = new RegExp(REGEXP_ONLY_DIGITS);

describe("OTP input boundary", () => {
  it("accepts six ASCII digits", () => {
    expect(pattern.test("123456")).toBe(true);
    expect(pattern.test("000000")).toBe(true);
  });

  it("rejects letters and separators", () => {
    expect(pattern.test("12345a")).toBe(false);
    expect(pattern.test("123-456")).toBe(false);
    expect(pattern.test("abc")).toBe(false);
  });

  it("filters characters only — length is enforced by maxLength and submit", () => {
    // ^\d+$ accepts any digit count, so a partial code still passes the input
    // filter; `isCompleteTotpCode` and the disabled submit button are what
    // stop a short code from being sent.
    expect(pattern.test("12345")).toBe(true);
    expect(isCompleteTotpCode("12345")).toBe(false);
  });

  it("normalises localised digits before they are tested", () => {
    // Raw Arabic-Indic digits would fail the ASCII pattern; normalisation is
    // what makes them acceptable, and is what pasteTransformer/onChangeCapture
    // run before the value is stored.
    expect(pattern.test("٠٣٢١١٠")).toBe(false);
    expect(pattern.test(normalizeTotpCode("٠٣٢١١٠"))).toBe(true);
    expect(pattern.test(normalizeTotpCode("１２３４５６"))).toBe(true);
  });

  it("only enables submit for a complete code", () => {
    expect(isCompleteTotpCode("123456")).toBe(true);
    expect(isCompleteTotpCode(normalizeTotpCode("٠٣٢١١٠"))).toBe(true);
    expect(isCompleteTotpCode("12345")).toBe(false);
    expect(isCompleteTotpCode("abc123")).toBe(false);
  });
});
