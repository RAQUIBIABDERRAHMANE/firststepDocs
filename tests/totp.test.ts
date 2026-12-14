import { describe, expect, it } from "vitest";
import { generateSecret, generateSync } from "otplib";
import { verifyTotpToken } from "../src/lib/auth/password";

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
});
