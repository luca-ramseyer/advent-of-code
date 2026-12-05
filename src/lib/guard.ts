// Pure owner check, kept free of Next/Auth imports so it can be unit tested.

export type MaybeSession = { user?: { login?: string | null } | null } | null | undefined;

export function isOwnerLogin(login: unknown, owner: string): boolean {
  return typeof login === "string" && login.length > 0 && login.toLowerCase() === owner.toLowerCase();
}

export function isOwnerSession(session: MaybeSession, owner: string): boolean {
  return isOwnerLogin(session?.user?.login, owner);
}
