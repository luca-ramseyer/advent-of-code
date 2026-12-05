import { describe, expect, it } from "vitest";
import { isOwnerLogin, isOwnerSession } from "@/lib/guard";

describe("owner guard", () => {
  const owner = "luca-ramseyer";

  it("accepts the owner (case-insensitive)", () => {
    expect(isOwnerSession({ user: { login: "luca-ramseyer" } }, owner)).toBe(true);
    expect(isOwnerSession({ user: { login: "Luca-Ramseyer" } }, owner)).toBe(true);
  });

  it("rejects other users, anonymous and malformed sessions", () => {
    expect(isOwnerSession({ user: { login: "someone-else" } }, owner)).toBe(false);
    expect(isOwnerSession({ user: { login: "" } }, owner)).toBe(false);
    expect(isOwnerSession({ user: {} }, owner)).toBe(false);
    expect(isOwnerSession({ user: null }, owner)).toBe(false);
    expect(isOwnerSession(null, owner)).toBe(false);
    expect(isOwnerSession(undefined, owner)).toBe(false);
    expect(isOwnerLogin(undefined, owner)).toBe(false);
    expect(isOwnerLogin("luca-ramseyer-evil", owner)).toBe(false);
  });
});
