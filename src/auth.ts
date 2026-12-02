/**
 * Auth.js v5 — sessions JWT, provider Credentials.
 *
 * Pourquoi JWT et pas des sessions en base ? Le provider Credentials ne
 * supporte pas les sessions `database` dans Auth.js v5, et un JWT signé évite
 * un aller-retour Postgres sur chaque requête d'un éditeur qui en fait
 * beaucoup. La révocation immédiate est compensée par `tokenVersion`
 * (à incrémenter sur changement de mot de passe) — cf. `session.ts`.
 */

import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { compare } from "bcryptjs";
import { basePrisma } from "@/lib/db/prisma";

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  secret: process.env.AUTH_SECRET ?? "nayora-dev-secret-not-for-production",
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 30 },
  pages: { signIn: "/connexion" },
  providers: [
    Credentials({
      name: "Email",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Mot de passe", type: "password" },
      },
      async authorize(raw) {
        const email = String(raw?.email ?? "").trim().toLowerCase();
        const password = String(raw?.password ?? "");
        if (!email || password.length < 8) return null;

        const user = await basePrisma.user.findFirst({
          where: { email, deletedAt: null },
          select: { id: true, email: true, name: true, image: true, passwordHash: true },
        });
        if (!user?.passwordHash) return null;

        const valid = await compare(password, user.passwordHash);
        if (!valid) return null;

        return { id: user.id, email: user.email, name: user.name, image: user.image };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user?.id) token.uid = user.id;
      return token;
    },
    async session({ session, token }) {
      if (session.user && typeof token.uid === "string") {
        session.user.id = token.uid;
      }
      return session;
    },
  },
});
