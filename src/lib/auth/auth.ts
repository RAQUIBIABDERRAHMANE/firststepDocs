import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";
import { prisma } from "@/lib/database/prisma";
import {
  normalizeTotpCode,
  verifyPassword,
  verifyTotpToken,
} from "@/lib/auth/password";
import { checkRateLimit } from "@/lib/auth/rate-limit";

class TwoFactorRequiredError extends CredentialsSignin {
  code = "2FA_REQUIRED";
}

class InvalidTwoFactorError extends CredentialsSignin {
  code = "INVALID_2FA";
}

class RateLimitedError extends CredentialsSignin {
  code = "RATE_LIMITED";
}

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  totpCode: z.string().optional(),
});

export const { handlers, auth, signIn, signOut } = NextAuth({
  session: {
    strategy: "jwt",
    maxAge: 60 * 60 * 12, // 12 hours
  },
  pages: {
    signIn: "/login",
  },
  callbacks: {
    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = user.id;
        token.role = (user as { role?: string }).role ?? "OWNER";
        token.language = (user as { language?: string }).language ?? "fr";
        token.currency = (user as { currency?: string }).currency ?? "MAD";
        token.timezone =
          (user as { timezone?: string }).timezone ?? "Africa/Casablanca";
        token.dateFormat =
          (user as { dateFormat?: string }).dateFormat ?? "dd/MM/yyyy";
      }
      if (trigger === "update" && session) {
        if (session.name) token.name = session.name;
        if (session.language) token.language = session.language;
        if (session.currency) token.currency = session.currency;
        if (session.timezone) token.timezone = session.timezone;
        if (session.dateFormat) token.dateFormat = session.dateFormat;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user && token) {
        session.user.id = String(token.id ?? "");
        session.user.role = String(token.role ?? "OWNER");
        session.user.language = String(token.language ?? "fr");
        session.user.currency = String(token.currency ?? "MAD");
        session.user.timezone = String(token.timezone ?? "Africa/Casablanca");
        session.user.dateFormat = String(token.dateFormat ?? "dd/MM/yyyy");
      }
      return session;
    },
  },
  providers: [
    Credentials({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
        totpCode: { label: "2FA Code", type: "text" },
      },
      async authorize(rawCredentials) {
        const parsed = loginSchema.safeParse(rawCredentials);
        if (!parsed.success) {
          return null;
        }

        const email = parsed.data.email.toLowerCase().trim();
        const rl = checkRateLimit(`login:${email}`, 10, 5 * 60_000);
        if (!rl.allowed) {
          throw new RateLimitedError();
        }

        const user = await prisma.user.findUnique({
          where: { email },
        });

        if (!user) {
          console.warn(`[auth] login failed: no user for ${email}`);
          return null;
        }

        const validPassword = await verifyPassword(
          parsed.data.password,
          user.passwordHash
        );
        if (!validPassword) {
          console.warn(`[auth] login failed: wrong password for ${email}`);
          await prisma.loginHistory.create({
            data: {
              userId: user.id,
              success: false,
              reason: "Invalid password",
            },
          });
          return null;
        }

        if (user.twoFactorEnabled && user.twoFactorSecret) {
          const code = parsed.data.totpCode?.trim();
          if (!code) {
            throw new TwoFactorRequiredError();
          }
          const validTotp = verifyTotpToken(code, user.twoFactorSecret);
          if (!validTotp) {
            console.warn(
              `[auth] login failed: invalid 2FA for ${email} (received ${normalizeTotpCode(code).length} digits)`
            );
            await prisma.loginHistory.create({
              data: {
                userId: user.id,
                success: false,
                reason: "Invalid 2FA code",
              },
            });
            throw new InvalidTwoFactorError();
          }
        }

        await prisma.loginHistory.create({
          data: {
            userId: user.id,
            success: true,
          },
        });

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          language: user.language,
          currency: user.currency,
          timezone: user.timezone,
          dateFormat: user.dateFormat,
        };
      },
    }),
  ],
});
