import NextAuth, { type DefaultSession } from "next-auth";
import GitHub from "next-auth/providers/github";
import { NextResponse } from "next/server";
import { isOwnerLogin, isOwnerSession } from "@/lib/guard";

declare module "next-auth" {
  interface Session {
    user: { login?: string } & DefaultSession["user"];
  }
}

const owner = () => process.env.OWNER_GITHUB_USERNAME || "luca-ramseyer";

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  session: { strategy: "jwt" },
  providers: [
    GitHub({
      clientId: process.env.GITHUB_ID ?? process.env.AUTH_GITHUB_ID,
      clientSecret: process.env.GITHUB_SECRET ?? process.env.AUTH_GITHUB_SECRET,
    }),
  ],
  callbacks: {
    // Only the owner may sign in at all. Everyone else stays anonymous/read-only.
    signIn({ profile }) {
      return isOwnerLogin(profile?.login, owner());
    },
    jwt({ token, profile }) {
      if (profile?.login) token.login = String(profile.login);
      return token;
    },
    session({ session, token }) {
      if (typeof token.login === "string") session.user.login = token.login;
      return session;
    },
  },
});

/** Server-side check for API routes and pages. Never trust the client. */
export async function isOwner(): Promise<boolean> {
  return isOwnerSession(await auth(), owner());
}

/** Returns a 401/403 response for non-owners, or null when the caller is the owner. */
export async function ownerGuard(): Promise<NextResponse | null> {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  if (!isOwnerSession(session, owner())) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  return null;
}
