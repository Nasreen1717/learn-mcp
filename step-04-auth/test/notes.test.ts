import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { createNote, deleteNote, getNote, listNotes } from "../src/notes";
import { isAdmin, requireAdmin } from "../src/roles";

// Har test ko apni nayi company aur user ids, taake tests ek doosre se na takrayein.
function newScope() {
  return { orgId: `org-${crypto.randomUUID()}`, userId: `user-${crypto.randomUUID()}` };
}

describe("notes belong to one user in one company", () => {
  it("the owner can create then read their own note", async () => {
    const me = newScope();
    const note = await createNote(env.NOTES, me, { title: "Karachi Foods", body: "Ali wants price list", tag: "customer" });
    const fetched = await getNote(env.NOTES, me, note.id);
    expect(fetched?.body).toBe("Ali wants price list");
  });

  it("another user in the same company cannot read my note", async () => {
    const me = newScope();
    const colleague = { orgId: me.orgId, userId: `user-${crypto.randomUUID()}` };
    const note = await createNote(env.NOTES, me, { title: "Private", body: "only mine", tag: "general" });

    expect(await getNote(env.NOTES, colleague, note.id)).toBeNull();
    const list = await listNotes(env.NOTES, colleague, { limit: 50 });
    expect(list.notes).toHaveLength(0);
  });

  it("a user from another company cannot read my note, even with my user id", async () => {
    const me = newScope();
    const outsider = { orgId: `org-${crypto.randomUUID()}`, userId: me.userId };
    const note = await createNote(env.NOTES, me, { title: "Secret", body: "company data", tag: "price" });

    expect(await getNote(env.NOTES, outsider, note.id)).toBeNull();
    const list = await listNotes(env.NOTES, outsider, { limit: 50 });
    expect(list.notes).toHaveLength(0);
  });

  it("another user cannot delete my note", async () => {
    const me = newScope();
    const other = newScope();
    const note = await createNote(env.NOTES, me, { title: "Keep", body: "do not delete", tag: "general" });

    expect(await deleteNote(env.NOTES, other, note.id)).toBe(false);
    expect(await getNote(env.NOTES, me, note.id)).not.toBeNull();
  });

  it("refuses to work without a company and user", async () => {
    await expect(getNote(env.NOTES, { orgId: "", userId: "" }, "x")).rejects.toThrow();
  });

  it("20 concurrent create_note calls each keep their own data", async () => {
    const me = newScope();
    const bodies = Array.from({ length: 20 }, (_, i) => `body-${i}`);
    const created = await Promise.all(
      bodies.map((b, i) => createNote(env.NOTES, me, { title: `Note ${i}`, body: b, tag: "general" })),
    );
    expect(new Set(created.map((n) => n.id)).size).toBe(20);
    const fetched = await Promise.all(created.map((n) => getNote(env.NOTES, me, n.id)));
    fetched.forEach((f, i) => expect(f?.body).toBe(bodies[i]));
  });
});

describe("roles", () => {
  it("a member is refused with a 403-style error", () => {
    const denied = requireAdmin("member");
    expect(denied?.isError).toBe(true);
    expect(denied?.content[0].text).toContain("403");
  });

  it("admin and owner are allowed", () => {
    expect(requireAdmin("admin")).toBeNull();
    expect(requireAdmin("owner")).toBeNull();
    expect(isAdmin("admin,member")).toBe(true);
    expect(isAdmin("member")).toBe(false);
    expect(isAdmin("")).toBe(false);
  });
});

