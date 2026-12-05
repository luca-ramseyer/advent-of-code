"use client";

import Link from "next/link";
import { signIn, signOut, useSession } from "next-auth/react";
import { ThemeToggle } from "./ThemeToggle";

export function Header() {
  const { data: session, status } = useSession();
  return (
    <header className="header">
      <div className="container header-inner">
        <Link href="/" className="brand">
          <span className="mono">{"{aoc}"}</span>
          <span className="brand-name">Luca&apos;s Advent of Code</span>
        </Link>
        <div className="header-spacer" />
        <ThemeToggle />
        {status === "authenticated" ? (
          <button className="btn btn-quiet" onClick={() => signOut()}>
            Sign out <span className="muted mono small">{session.user?.login}</span>
          </button>
        ) : status === "unauthenticated" ? (
          <button className="btn btn-quiet" onClick={() => signIn("github")}>
            Owner sign in
          </button>
        ) : null}
      </div>
    </header>
  );
}
