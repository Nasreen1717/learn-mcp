# Bad vs good tool design

Bad version: `src/bad-example.ts`. Good version: the 4 tools in `src/index.ts`.

| | Bad (`notes`) | Good (`list_notes`, `get_note`, `create_note`, `delete_note`) |
|---|---|---|
| Name | `notes` is vague. The model cannot tell what it does. | Verb + noun, in the words a user says ("list my notes"). |
| Description | None. The model never learns when to call it. | Says what it does and when to use it (for example "use list_notes first"). |
| Input schema | `action: string` and `data: any`, so any value passes. | Required fields, string limits, an enum for `tag`, a limit of 1 to 50. |
| Granularity | One tool does everything, so a read and a delete look alike. | Four tools, each with its own schema and annotations. |
| Annotations | None. The host cannot warn before a delete. | `readOnlyHint` on read tools, `destructiveHint` on `delete_note`. |
| Output | A plain JSON string. | `structuredContent` plus a short text summary. |
| Errors | Throws `ERR_404`. The model says "server is down". | "No note has the id ... Call list_notes", so the model can recover. |

Why the good version is called correctly more often: the model chooses a tool only from its name, description and schema. The good tools give it clear words to match, safe limits on inputs, and error messages that say what to do next.