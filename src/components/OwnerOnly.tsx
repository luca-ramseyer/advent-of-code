"use client";

import { useSession } from "next-auth/react";

// Visibility only. Every owner action is enforced again on the server.
// Only the owner can complete sign-in (signIn callback), so any session is the owner.
export function OwnerOnly({ children }: { children: React.ReactNode }) {
  const { status } = useSession();
  return status === "authenticated" ? <>{children}</> : null;
}
