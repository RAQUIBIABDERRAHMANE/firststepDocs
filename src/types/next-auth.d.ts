import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: string;
      language: string;
      currency: string;
      timezone: string;
      dateFormat: string;
    } & DefaultSession["user"];
  }
}
