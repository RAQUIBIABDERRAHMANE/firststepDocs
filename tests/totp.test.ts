import { describe, expect, it } from "vitest";
import { generateSecret, generateSync } from "otplib";
import { verifyTotpToken } from "../src/lib/auth/password";
import {
  isCompleteTotpCode,
  normalizeTotpCode,
} from "../src/lib/auth/totp-code";

/**
 * otplib v13 changed its default `epochTolerance` from one step to zero, which
 * rejected correct codes typed a few seconds off or near a step boundary. The
 * app pins one step of drift; these tests keep that contract.
 */
describe("TOTP verification", () => {
  const secret = generateSecret();
  const step = (offset: number) =>
    generateSync({ secret, epoch: Math.floor(Date.now() / 1000) + offset });

  it("accepts the current code", () => {
    expect(verifyTotpToken(step(0), secret)).toBe(true);
  });

  it("accepts one step of clock drift in either direction", () => {
    expect(verifyTotpToken(step(-30), secret)).toBe(true);
    expect(verifyTotpToken(step(30), secret)).toBe(true);
  });

  it("rejects codes beyond the tolerance window", () => {
    expect(verifyTotpToken(step(-90), secret)).toBe(false);
    expect(verifyTotpToken(step(90), secret)).toBe(false);
  });

  it("ignores spaces and separators pasted from an authenticator", () => {
    const code = step(0);
    expect(verifyTotpToken(`${code.slice(0, 3)} ${code.slice(3)}`, secret)).toBe(
      true
    );
    expect(verifyTotpToken(`${code.slice(0, 3)}-${code.slice(3)}`, secret)).toBe(
      true
    );
  });

  it("rejects wrong, short and empty input", () => {
    const code = step(0);
    const wrong = code === "000000" ? "111111" : "000000";
    expect(verifyTotpToken(wrong, secret)).toBe(false);
    expect(verifyTotpToken("123", secret)).toBe(false);
    expect(verifyTotpToken("", secret)).toBe(false);
  });

  it("accepts localised digits from Arabic, Persian and fullwidth keyboards", () => {
    const code = step(0);
    const toDigits = (zero: number) =>
      [...code]
        .map((d) => String.fromCodePoint(zero + Number(d)))
        .join("");

    // Arabic-Indic (Arabic locale) — the case that failed in production.
    expect(verifyTotpToken(toDigits(0x0660), secret)).toBe(true);
    // Extended Arabic-Indic (Persian / Urdu).
    expect(verifyTotpToken(toDigits(0x06f0), secret)).toBe(true);
    // Fullwidth (Japanese / Chinese IME).
    expect(verifyTotpToken(toDigits(0xff10), secret)).toBe(true);
  });

  it("normalises to ASCII digits, dropping separators", () => {
    expect(normalizeTotpCode("٠٣٢١١٠")).toBe("032110");
    expect(normalizeTotpCode("１２３ ４５６")).toBe("123456");
    expect(normalizeTotpCode("123-456")).toBe("123456");
    expect(normalizeTotpCode("abc")).toBe("");
  });

  it("treats only a complete code as submittable", () => {
    expect(isCompleteTotpCode("123456")).toBe(true);
    expect(isCompleteTotpCode("٠٣٢١١٠")).toBe(true);
    expect(isCompleteTotpCode("12345")).toBe(false);
    expect(isCompleteTotpCode("")).toBe(false);
  });
});
