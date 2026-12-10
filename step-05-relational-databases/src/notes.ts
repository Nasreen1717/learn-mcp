import { z } from "zod";

export const TAGS = ["customer", "price", "followup", "general"] as const;

export const NoteSchema = z.object({
  id: z.string(),
  title: z.string(),
  body: z.string(),
  tag: z.enum(TAGS),
  createdAt: z.string(),
});
export type Note = z.infer<typeof NoteSchema>;

// Chhoti summary (bina body ke), taake list_notes ka jawab chhota rahe.
export const NoteSummarySchema = NoteSchema.omit({ body: true });
export type NoteSummary = z.infer<typeof NoteSummarySchema>;

// Kis company aur kis user ke notes. Ye dono verified token aur D1 se aate hain,
// tool ke argument se kabhi nahi.
export type Scope = { orgId: string; userId: string };

// Har key: org:<orgId>:user:<userId>:note:<noteId>
// Prefix scope se banta hai, is liye koi bhi id de, key hamesha isi user ke prefix ke andar rehti hai.
function prefixFor(scope: Scope): string {
  if (!scope.orgId || !scope.userId) {
    throw new Error("Notes need a signed-in user and company");
  }
  return `org:${scope.orgId}:user:${scope.userId}:note:`;
}

export async function createNote(
  kv: KVNamespace,
  scope: Scope,
  input: { title: string; body: string; tag: Note["tag"] },
): Promise<Note> {
  const note: Note = {
    id: crypto.randomUUID().slice(0, 8),
    title: input.title,
    body: input.body,
    tag: input.tag,
    createdAt: new Date().toISOString(),
  };
  const { body: _body, ...summary } = note;
  // Summary metadata mein rakhte hain, taake list mein har note alag se parhna na pare.
  await kv.put(prefixFor(scope) + note.id, JSON.stringify(note), { metadata: summary });
  return note;
}

export async function getNote(kv: KVNamespace, scope: Scope, id: string): Promise<Note | null> {
  const raw = await kv.get(prefixFor(scope) + id);
  if (raw === null) return null;
  return NoteSchema.parse(JSON.parse(raw));
}

export async function listNotes(
  kv: KVNamespace,
  scope: Scope,
  opts: { limit: number; cursor?: string },
): Promise<{ notes: NoteSummary[]; nextCursor: string | null }> {
  const result = await kv.list<NoteSummary>({
    prefix: prefixFor(scope),
    limit: opts.limit,
    cursor: opts.cursor,
  });
  const notes: NoteSummary[] = [];
  for (const key of result.keys) {
    const parsed = NoteSummarySchema.safeParse(key.metadata);
    if (parsed.success) notes.push(parsed.data);
  }
  return {
    notes,
    nextCursor: result.list_complete ? null : result.cursor,
  };
}

export async function deleteNote(kv: KVNamespace, scope: Scope, id: string): Promise<boolean> {
  const key = prefixFor(scope) + id;
  const existing = await kv.get(key);
  if (existing === null) return false;
  await kv.delete(key);
  return true;
}