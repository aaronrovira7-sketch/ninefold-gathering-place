import { describe, it, expect } from "vitest";
import { MEMBERS, memberCredential, passwordIssue } from "@/lib/network";
describe("Private network rules", () => {
  it("allows exactly the nine official usernames", () => {
    expect(MEMBERS).toEqual([
      "sara",
      "andrea",
      "angie",
      "aaron",
      "angeles",
      "ricely",
      "nirvana",
      "sami",
      "isa",
    ]);
    for (const member of MEMBERS)
      expect(memberCredential(member)).toBe(`${member}@helvetica.local`);
    expect(() => memberCredential("outsider")).toThrow();
  });
  it("normalizes usernames without revealing another account", () => {
    expect(memberCredential(" AARON ")).toBe("aaron@helvetica.local");
    expect(() => memberCredential("aaron@example.com")).toThrow();
  });
  it("requires confirmation for a personal password change", () => {
    expect(passwordIssue("a-new-secret", "different")).toBe("Las contraseñas no coinciden.");
    expect(passwordIssue("a-new-secret", "a-new-secret")).toBeNull();
    expect(passwordIssue("short", "short")).not.toBeNull();
  });
});
