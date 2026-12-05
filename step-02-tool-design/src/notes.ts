import { z } from "zod";

// Har note KV mein "note:<id>" key par save hota hai.
const KEY_PREFIX = "note:";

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

export async function createNote(
  kv: KVNamespace,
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
  await kv.put(KEY_PREFIX + note.id, JSON.stringify(note), { metadata: summary });
  return note;
}

export async function getNote(kv: KVNamespace, id: string): Promise<Note | null> {
  const raw = await kv.get(KEY_PREFIX + id);
  if (raw === null) return null;
  return NoteSchema.parse(JSON.parse(raw));
}

export async function listNotes(
  kv: KVNamespace,
  opts: { limit: number; cursor?: string },
): Promise<{ notes: NoteSummary[]; nextCursor: string | null }> {
  const result = await kv.list<NoteSummary>({
    prefix: KEY_PREFIX,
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

export async function deleteNote(kv: KVNamespace, id: string): Promise<boolean> {
  const existing = await kv.get(KEY_PREFIX + id);
  if (existing === null) return false;
  await kv.delete(KEY_PREFIX + id);
  return true;
}