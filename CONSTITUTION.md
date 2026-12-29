# CONSTITUTION.md: learn-mcp Bootcamp (Build and Sell MCP Apps)

Ye file mera rule book aur progress tracker hai. Har din kaam shuru karne se pehle isay parhna hai, aur kaam khatam karke update karna hai.

Version: 13 (29 Dec: Step 7 in progress, instructions 1 to 3)

---

## 1. Goal

- Panaversity ka **learn-mcp** bootcamp (CCDV-F Part I) apne fork mein complete karna.
- Mera fork: `github.com/Nasreen1717/learn-mcp`
- Original repo (sirf parhne ke liye): `github.com/panaversity/learn-mcp`
- Local folder (root): `C:\Users\abc\Documents\GitHub\learn-mcp`
- **Deadline: koi nahi. Jab free hon, tab kaam (16 Dec 2026 ka faisla)**
- Submission: **ek hi baar, form se** (https://forms.gle/u1m8F7UjDJxk3J9M6), kaam fork se judge hota hai. Details Section 15 mein.
- Client (farzi): **Stockroom**. Steps 1 se 20 mein sales assistant, Step 21 mein capstone.

### Target (apni raftaar se)
- **Foundation (Steps 1 se 4): DONE (8 Dec)**
- Agla: **Professional (Steps 5 se 10)**
- Phir Advanced (Steps 11 se 21) aur Exam (22 se 24), agar chahun

---

## 2. Rules (kabhi todna nahi)

1. **Pehle samjho, phir submit karo.** Agar main apna code explain nahi kar sakti, to wo submit nahi hoga.
2. **Do not open pull requests** panaversity/learn-mcp par. Sirf apne fork mein kaam.
3. **Secrets kabhi chat ya GitHub par nahi.** Keys sirf `.dev.vars` file mein. `.gitignore` check karna. Sirf `.dev.vars.example` (placeholders ke saath) commit hogi.
4. **Commit, tag aur push main khud karungi** (GitHub Desktop se). AI kabhi commit nahi karega.
5. Bootcamp ki apni files edit nahi karni: `README.md`, `AGENTS.md`, `SUBMITTING.md`, `.claude/skills/`, aur har step ka `README.md`. Apne notes har step ke folder ki `NOTES.md` mein.
6. Sirf **test mode** accounts (Stripe test mode). Kisi client ya employer ka production account kabhi nahi.
7. Har step tab complete hai jab wo **real Claude client mein chal kar dikhaye**, sirf parhna kaafi nahi.
8. Neon free plan mein 10 branches hain. Har step ke grade hone ke baad us ki branch delete karni hai.
9. **Failed test ya cross-tenant leak = step done nahi**, chahe code kitna bhi acha lage.
10. **Tag final hai.** Push ke baad tag move ya delete nahi. Fix chahiye to commit karo aur naya tag `step-01-done-v2` lagao (grader sab se high version parhta hai).
11. **Automatic fail:** kisi aur company ka data nazar aana (cross-tenant leak), commit hui secret jo rotate nahi ki, server URL par na milna, ya kisi aur student ka code copy.
12. **Server chalta rehna chahiye** jab tak step grade na ho. Har step ka live `/mcp` URL us step ki `NOTES.md` ke **top** par.
13. Screenshots commit karne se pehle private cheezein crop karo (email, doosri chats, keys), kyunke fork public hai. Screenshots tag se pehle commit hon.

---

## 3. Zero-Cost AI Workflow (mera tareeqa)

Ye bootcamp bina paid plan ke mumkin hai (ek student ne $0 mein complete kiya). Free ka matlab unlimited nahi, limits hongi.

### Free tools
| Kaam | Tool | Free limit |
|---|---|---|
| Hosting | Cloudflare Workers (free plan) | chhoti usage |
| Database | Neon (free plan) | 10 branches per project |
| Code save | GitHub | free |
| Payment | Stripe **test mode** | asli paise nahi |
| Domain | `*.workers.dev` free subdomain | custom domain par kharcha |
| AI help | Free Claude chat (aur doosre free AI options) | message limit |

### 6 aadatein (free AI se acha kaam lene ke liye)
1. **Plan first:** AI ko code likhne se pehle plan aur file layout batane do.
2. **Small pieces:** poora step ek saath nahi, ek ek chhota task.
3. **Verify everything:** AI ka code khud parho aur chala kar check karo.
4. **Fix errors:** poora error message copy karke AI ko dikhao, andaza nahi.
5. **Right model:** har kaam ke liye munasib AI. Lambay code ke liye behtar model, chhote sawal ke liye halka.
6. **Sabr:** free AI slow ho sakta hai aur limit khatam ho sakti hai. Log likho aur kal dobara.

Sab se zaroori: **AI ki har baat sahi nahi hoti. Kaam AI se karwao, lekin result ki tasdeeq khud karo.**

### Free AI ke options (README ka "Affordable Agentic AI Development" guide)
Codex, OpenCode, direct model APIs aur local models ke options wahan hain. Limit khatam ho to inhein dekhna.

### Free ki limits (yaad rakhna)
- Free chat mein messages ki limit hai, lambi coding sessions ruk sakti hain.
- Claude Code jaisa auto file edit nahi hoga, code khud paste karna hoga.
- Step 17 se evals Anthropic API use karte hain, jis ka alag chhota kharcha hai.
- Custom domain aur production use par kharcha aa sakta hai.

---

## 4. Prerequisites checklist

- [x] GitHub Desktop install aur sign in
- [x] Repo **Fork** kiya (`Nasreen1717/learn-mcp`)
- [x] Fork **Clone** kiya (GitHub Desktop)
- [x] Fork behavior: "For my own purposes" (Repository, Repository settings, Fork behavior)
- [x] `CONSTITUTION.md` root folder mein rakhi
- [x] Node.js **24 ya naya** (LTS) + npm: `node --version` se check
- [x] Git install: `git --version` se check
- [x] Wrangler: `npx wrangler --version` (pehli baar `y` likhna)
- [x] VS Code install (code paste aur edit ke liye)
- [x] Cloudflare account (free)
- [x] Neon account (free, **Step 5 se pehle zaroori**)
- [x] ChatGPT account (custom MCP server test ke liye, plan par depend karta hai)
- [ ] Fork sync: har step se pehle GitHub par "Sync fork, Update branch", phir GitHub Desktop mein Fetch origin aur Pull origin

---

## 5. Free chat ka daily workflow

README ka suggested tareeqa Claude Projects aur Claude Code ka hai. Main free chat use kar rahi hoon, is liye:

1. "learn-mcp" project mein naya chat kholo (ye file project knowledge mein ho). **Section 11 ka "Resume Prompt"** paste karo.
2. Jo step chal raha hai, uska `README.md` paste karo (Notepad mein kholo, Ctrl+A, Ctrl+C).
3. Claude se kaho: "Pehle plan batao, phir complete ready-to-paste files do."
4. Files VS Code mein apne step folder mein paste karo.
5. Terminal mein commands chalao. Error ya screenshot chat mein bhejo.
6. Step chalne ke baad **Claude aur ChatGPT mein test** karo. Screenshots save karo: `claude.png` aur `chatgpt.png` (us step ke folder mein).
7. `NOTES.md` mein 3 lines likho (Section 8).
8. GitHub Desktop mein review, commit, tag, push (Section 6).
9. **Aaj ka kaam Section 10 (Daily Log) mein likho.**

### Limit khatam hone par
- Ruk jao, log mein likho kahan rukey: kaunsa step, kaunsi file, kaunsa error.
- Agle din naye chat mein Resume Prompt + log ki last entry paste karo.
- Har step ke liye **naya chat** behtar hai, taake limit kam khatam ho.

---

## 6. GitHub Desktop: kab chahiye

Har waqt nahi. Sirf 3 jagah:

1. **Step shuru karne se pehle:** sync (Fetch origin, Pull origin), sirf agar updates hon.
2. **Step khatam hone par:** diff parho, commit karo, tag banao.
3. **Push origin:** kaam GitHub par bhejna (backup aur grading ke liye zaroori).

Beech ka kaam: code **VS Code** mein, commands **terminal** mein, test **Claude/ChatGPT** mein.

### Commit, tag, push (har step ke end par)
1. Changes tab mein diff parho, ek line mein samjho kya badla.
2. Summary likho (jaise `step-01: hello world mcp`), **Commit to main**.
3. History tab, commit par right click, **Create Tag...**, naam `step-01-done`.
4. **Push origin** (commit aur tag dono GitHub par jate hain).
5. Apne fork ke GitHub page par check karo: commit history aur Tags mein nazar aaye.

Roz kaam khatam karte waqt ek baar commit aur push karna acha hai, kaam safe rehta hai.

---

## 7. Roadmap: 21 Steps

Har step ke folder mein README hai. Pehle us ke **"Stockroom's ask"** aur **"Learn first"** parho.

### Step 0: Readiness Check (graded nahi, lekin pehle karna)
Folder: `step-00-readiness-check`. 7 chhote self-tests. Pass to skip reading, fail to book sections parho aur dobara test.

- [x] **Check 1, Git/GitHub:** fork, clone, commit, tag, push. Test: `NOTES.md` banao, commit summary `step-00: readiness check`, tag `step-00-done`, push, GitHub par dono dikhein.
- [x] **Check 2, Terminal:** `node --version`, `npm --version`, `git --version`, `npx wrangler --version` sab version dikhayein (Node 24+). Environment variable test: `$env:STOCKROOM_ENV = "dev"` (PowerShell), phir `echo $env:STOCKROOM_ENV`. Nayi window mein dobara echo karo, kuch nahi aayega (kyun? kyunke variable sirf us window ke liye tha).
- [x] **Check 3, TypeScript parhna:** `checkStock` function ke 3 sawal. Jawab: (1) `{ ok: false, message: "sku and a positive whole quantity are required" }` kyunke 2.5 whole number nahi. (2) `await` kyunke `fetch` promise deta hai. (3) 404 par `{ ok: false, message: "Stock service answered 404" }`.
- [x] **Check 4, HTTP/JSON:** `curl.exe -i https://api.github.com/repos/panaversity/learn-mcp` (Windows mein `curl.exe`). Status code, `content-type`, `default_branch` batao. Repo na ho to 404.
- [x] **Check 5, SQL:** JOIN + WHERE + GROUP BY query ka result: ek row, `Karachi Foods | 500`.
- [x] **Check 6, Secrets:** `.gitignore` mein `.dev.vars` dhundo. Local mein `.dev.vars`, production mein `wrangler secret put`. Key galti se push ho jaye to **pehle key rotate karo** (nayi banao, purani revoke).
- [x] **Check 7, Claude project:** README Claude Projects maangta hai. **Free plan par Projects available hain (maximum 5)**, is liye "learn-mcp" project banao aur ye file project knowledge mein rakho. `step-00-readiness-check/NOTES.md` mein agar "Projects available nahi" likha hai to wo line theek karni hai.
- [x] `step-00-readiness-check/NOTES.md`: tool versions + 7 checks ki table (Check, Passed?, What I read) + aakhir mein 3 reflection lines. Commit, tag `step-00-done`, push.

### Milestone 1: Remote MCP server (Steps 1 se 4), Foundation level
- [x] **Step 1, step-01-hello-world:** Cloudflare par minimal remote MCP server (details neeche Section 7A)
- [x] **Step 2, step-02-tool-design:** Achhe tools design karna
- [x] **Step 3, step-03-resources-and-prompts:** Resources aur prompts, kab tool ke bajaye inhein use karein
- [x] **Step 4, step-04-auth:** Better Auth + D1, sign-in, companies (tenants), roles **[Defence video zaroori]** (defence video done, form submit)

### Milestone 2: Multi-tenant business data (Steps 5 se 8)
- [x] **Step 5, step-05-relational-databases:** Neon Postgres, sales schema (3NF), read-only tools (details Section 7B)
- [x] **Step 6, step-06-neon-production:** Hyperdrive, paginated aur transactional tools, row-level security
- [ ] **Step 7, step-07-multi-tenancy:** Tenant isolation, har call mein tenant context, cross-tenant tests **<- ab yahan**
- [ ] **Step 8, step-08-semantic-search-pgvector:** pgvector search, citations ya "nahi pata" (abstain), question set **[Defence video zaroori]**

### Milestone 3: Screens aur skills (Steps 9 se 10), Professional level yahan khatam
- [ ] **Step 9, step-09-generative-ui-mcp-apps:** Fixed React widgets, model chunta hai, tool data bharta hai
- [ ] **Step 10, step-10-skills-over-mcp:** Skills server se serve karna (halka step) **[Defence video zaroori]**

### Milestone 4: State aur lambay kaam (Steps 11 se 15)
- [ ] **Step 11:** Durable Objects (drafts, rate limits)
- [ ] **Step 12:** Queues (bulk imports, retries)
- [ ] **Step 13:** Cloudflare Workflows (multi-step jobs)
- [ ] **Step 14:** Tasks (halka)
- [ ] **Step 15:** Events (halka) **[Defence video zaroori]**

### Milestone 5: Production (Steps 16 se 18)
- [ ] **Step 16:** Security hardening (least-privilege, elicitation, prompt injection, audit)
- [ ] **Step 17:** Testing, evals, observability (Anthropic API ka chhota kharcha)
- [ ] **Step 18:** Deploy aur test (claude.ai, Claude Desktop, ChatGPT) **[Defence video zaroori]**

### Milestone 6: Product (Steps 19 se 21), Advanced level
- [ ] **Step 19:** Intent-driven dashboard
- [ ] **Step 20:** Billing (Stripe test mode)
- [ ] **Step 21:** Capstone MCP app **[Defence video zaroori]**

### Extra (zaroori reading)
- [ ] "Sell the work, not the software" (4 short pages, The AI Agent Factory book). Ek baar shuru mein, ek baar capstone se pehle.

---

## 7A. Step 1 ki details: Hello World MCP Server

**Stockroom's ask:** Stockroom ko saboot chahiye ke uske customers Claude aur ChatGPT se aapke server tak pohanch sakte hain. Ek live `/mcp` URL aur 2 working tools wo saboot hain.

**Kya banana hai:**
- Worker ka naam: `learn-mcp-step-01` (deploy hoga `*.workers.dev` par)
- 2 tools: `greet` (required `name` string, greeting wapas) aur `get_time` (optional IANA `timezone`, current time)
- TypeScript, Cloudflare Workers, Streamable HTTP, **auth abhi nahi**
- Server `/mcp` par `createMcpHandler` (agents/mcp/server) aur MCP SDK v2 se. `McpAgent` (purani class) use nahi karni.
- Handler module level par ek baar, aur har request par factory naya `McpServer` banaye aur tools register kare. Request ki koi cheez module scope mein nahi rakhni (server stateless hai).

**Zaroori concepts (ek line mein):**
- Host = Claude/ChatGPT, client = host ke andar, server = mera code
- Remote server = HTTPS URL (Streamable HTTP), local = stdio
- Tool = function jo model call kare (name, description, input schema)
- Stateless: har request alag, sessions nahi. Jo yaad rakhna ho wo store (KV, D1, Neon) mein.

**Build ke 8 kaam (README ke prompts ka khulasa):**
1. Plan aur file layout (code se pehle). Sab code `step-01-hello-world/` mein.
2. Scaffold: `package.json`, `tsconfig`, wrangler config, server entry. TypeScript 7 sirf type-check ke liye. `compatibility_date` aaj ki date. `typecheck` script: `wrangler types && tsc`. Step ki `README.md` ko haath nahi lagana.
3. Tools: `greet` aur `get_time`, saaf descriptions aur schemas.
4. Local chalao aur **MCP Inspector** se tools dekho aur call karo.
5. Vitest test: 20 concurrent `greet` calls, har response mein apna naam. Samjho: server module level par ek baar bana to kya toot-ta.
6. `wrangler login`, phir `wrangler deploy`. **Deploy se pehle ruk kar samjho**, deploy aur secrets khud approve karna.
7. Claude (claude.ai/Desktop) aur ChatGPT mein custom connector add karo, `greet` call karwao.
8. Review aur `NOTES.md`.

**Free plan mein kaise:** README ke prompts Claude Code ke liye hain. Free chat mein ye prompt paste karo (Section 11 ke saath):
```
Step 1 ka README paste kiya hai. Pehle plan aur file layout batao (code se
pehle). Phir ek ek kaam ke liye complete ready-to-paste files do: package.json,
tsconfig.json, wrangler.jsonc aur src/index.ts. Har file ek ya do line mein
samjhao. Windows PowerShell commands do.
```

**Step 1 submission checklist:**
- [ ] Fork sync hai
- [ ] Sab code `step-01-hello-world/` mein aur fork par push
- [ ] Koi secret commit nahi (sirf `.dev.vars.example`)
- [ ] Apne Cloudflare account par deploy, `/mcp` URL chalta hai
- [ ] Claude (claude.ai ya Desktop) mein chalta hai
- [ ] ChatGPT (custom MCP server) mein chalta hai
- [ ] Screenshots `claude.png` aur `chatgpt.png` isi step folder mein (private cheezein crop karo), `greet` call dikhate hue
- [ ] `NOTES.md` ki **pehli line live `/mcp` URL** ho
- [ ] `NOTES.md` ke end mein 3 reflection lines
- [ ] Tag `step-01-done` push
- [ ] Submission form (fork URL, last step, live server URL)

---

## 7B. Step 5 ki details: Relational Databases aur Normal Forms (Neon)

**Stockroom's ask:** Notes kaafi nahi. Customers sales ke sawal poochna chahte hain ("pichle mahine sab se zyada kis ne khareeda?") aur unki history ek messy spreadsheet mein aati hai. Neon mein proper sales database banao jis se model jawab de sake.

**Pehle parho (Agent Factory book):** 19.1, 19.2, 19.3, 19.5, Field guide F5 aur F1, F2, 19.6. Optional: 18.8.

**Kya banana hai:**
- Step 4 ka server, ab Neon Postgres ke saath. Worker ka naam `learn-mcp-step-05`.
- Driver: **pg (node-postgres)**. Hyperdrive Step 6 mein aayega.
- **Auth D1 mein hi rahega.** KV notes tools aur `NOTES` binding **hat jayenge**, un ki jagah sales data.
- Numbered migrations (`db/migrations/`) aur ek chhota migration runner (npm script) jo record rakhe kaunsi chali.
- `staging.flat_sales`: ek saal ki flat sales (har order line ek row, customer aur product ki details har row mein repeat, kuch rows mein ek cell mein kai products).
- Normalized 3NF design: `customers`, `categories`, `products`, `orders`, `order_items`. Har row ka `org_id` (Step 4 ki company), aur key mein bhi (jaise `(org_id, order_id)`, foreign keys mein bhi `org_id`). Plus NOT NULL, CHECK, UNIQUE constraints.
- `unit_price` `order_items` mein **jaan boojh kar copy** (sale price catalog price badalne se na badle).
- Demo company ka sample data, aur seed script jo meri apni company mein copy kare.
- 3 read-only tools (fixed parameterized SQL, model se SQL kabhi nahi, `readOnlyHint`, har tool signed-in user ki company tak scoped):
  - `describe_schema`: tables, columns, keys
  - `answer_business_question`: 10 named questions (monthly_revenue, top_products, best customers...)
  - `compare_designs`: same sawal flat table aur normalized tables par, anomalies dikhaye

**Zaroori concepts (ek line mein):**
- Primary key = row ki pehchan. Foreign key = doosri table ki row ki taraf ishara.
- 1NF: ek cell mein ek value. 2NF: composite key mein har column poori key par depend. 3NF: koi column kisi doosre non-key column par depend nahi.
- Migration = numbered SQL file jo schema ek baar, tarteeb se badle. Purani file edit nahi, naya migration.
- Query mein input kabhi string jor kar nahi, parameter se (SQL injection).

**Neon setup (khud karna, Claude ke paas account access nahi):**
1. Neon project banao.
2. Branch `step-05` banao, phir `step-05` se ek `dev` branch (experiment ke liye).
3. Connection string sirf `.dev.vars` aur `wrangler secret put` mein. Chat ya GitHub par kabhi nahi.

**Free chat ke liye 8 kaam (order mein):**
1. Step 4 code `step-05-relational-databases/` mein copy (AGENTS.md ka "Copying a step"), `learn-mcp-step-05` ke naam se.
2. Plan: Neon + pg, KV notes hatana, migration runner, tests (asli test DB, mock nahi).
3. Neon connect: secret, `pg` Client par error listener, migration runner script.
4. Pehli migration: `staging.flat_sales`, phir update, insert, delete anomaly queries se dekhna.
5. Normalize: 1NF, 2NF, 3NF ek ek migration. NOTES.md mein walkthrough aur **Mermaid ER diagram**.
6. 3 tools.
7. Fresh Neon branch par migrations, secret set, deploy (deploy se pehle ruk kar samjho).
8. Claude aur ChatGPT test, screenshots, NOTES.md.

**Practice questions (optional, graded nahi):** README ke 10 sawal bina AI ke hal karo, `NOTES.md` mein ek line likho (jaise `Practice: 1 B, 2 D...`). Step 22 (exam) hamare target mein nahi.

**Step 5 submission checklist:**
- [ ] Fork sync hai
- [ ] Sab code `step-05-relational-databases/` mein aur push
- [ ] Koi secret commit nahi (Neon connection string bhi nahi, sirf `.dev.vars.example`)
- [ ] Cloudflare par deploy, `/mcp` URL chalta hai
- [ ] Migrations fresh Neon branch par saaf chalti hain
- [ ] NOTES.md mein 1NF, 2NF, 3NF walkthrough aur ER diagram
- [ ] Claude mein chalta hai, ChatGPT mein chalta hai
- [ ] `claude.png` aur `chatgpt.png` (schema explain aur business question dikhate hue, private cheezein crop)
- [ ] NOTES.md ki **pehli line live `/mcp` URL**
- [ ] NOTES.md ke end mein 3 reflection lines
- [ ] Tag `step-05-done` push
- [ ] Form update (fork URL, last step, live server URL)

---

## 8. Har step ka Done Checklist

- [ ] Step README ka **Stockroom's ask** parha
- [ ] Code likha aur local mein chala
- [ ] Step ke tests pass
- [ ] Deploy hua (sirf jab step kahe)
- [ ] Claude mein test, `claude.png` save
- [ ] ChatGPT mein test, `chatgpt.png` save
- [ ] `NOTES.md` mein 3 lines: **kya seekha**, **kya mushkil tha aur kaise solve hua**, **agla kya khud seekhungi**
- [ ] Step 8 se aage: tenant-isolation check pass
- [ ] GitHub Desktop mein diff parha, commit
- [ ] Tag `step-NN-done`, Push origin
- [ ] Neon branch delete (grade hone ke baad)
- [ ] Main is step ka code **apne alfaaz mein explain kar sakti hoon**

Rule: agar main apna submit kiya hua code explain nahi kar sakti, to maine seekha nahi.

---

## 9. Progress Tracker

| Step | Status | Tag | Date | Notes |
|---|---|---|---|---|
| Setup | Done | | 2 Dec | Fork, clone, GitHub Desktop |
| 0 | Done | | 4 Dec | Readiness check |
| 1 | Done | step-01-done | 5 Dec | Deployed, Claude aur ChatGPT mein test, form submit |
| 2 | Done | step-02-done | 6 Dec | Deployed, Claude aur ChatGPT mein test, form submit |
| 3 | Done | step-03-done | 6 Dec | Resources (note://{id}), prompt summarize_notes, list-changed notification, Claude aur ChatGPT mein test |
| 4 | Done | step-04-done | 8 Dec | Better Auth + D1, companies, roles, defence video, form submit |
| 5 | Done | step-05-done | 18 Dec | Neon 3NF, seed, 3 read-only tools, Claude aur ChatGPT test pass, tag push verify (git ls-remote) |
| 6 | Done | step-06-done | 26 Dec | Hyperdrive, RLS + FORCE, paging, summary, create_order, Claude aur ChatGPT test, tag push verify, form update |
| 7 | In progress | | | Instruction 1 copy + Hyperdrive done; 2 TENANCY.md done; 3 tenant module + picker code written, typecheck aur 41 tests pass |
| 8 | Not started | | | |
| 9 | Not started | | | |
| 10 | Not started | | | |

Status values: Not started / In progress / Blocked / Done

### Kaam ka tareeqa
Koi fixed schedule nahi. Har session mein ek chhota task, phir tracker aur log update.

---

## 10. Daily Log

Har din ek entry. Limit khatam ho to yahin likho kahan ruki.

```
Date:
Step:
Aaj kya hua:
Kahan ruki (file / command / error):
Kal sab se pehle kya karna hai:
```

### Log entries

```
Date: 29 Dec 2026 (session 28 Dec raat)
Step: Step 7, In progress
Aaj kya hua: Step 6 code copy karke learn-mcp-step-07, nayi D1 aur Neon branch, apni Hyperdrive config, typecheck aur 24 purane tests pass. TENANCY.md likha. Instruction 3 ka code likha (tenant module, company tools, token orgId claim, /choose-company picker, 17 unit tests pass, typecheck pass). Kaam save hai, commit abhi nahi kiya.
Kahan ruki: Instruction 3 ka code mukammal, typecheck pass, poora npm test pass (3 files, 41 tests). Commit abhi nahi kiya.
Kal sab se pehle: instruction 3 ka code learner ko samjha kar GitHub Desktop se review/commit karwana, phir instruction 4 (tenants table, tenant router, dedicated database) shuru karna.
```

```
Date: 26 Dec 2026
Step: Step 6, Done
Aaj kya hua: NOTES.md typo theek, fork sync, Claude mein order #122 aur claude-3.png, secret check saaf, commit 0904db6, tag step-06-done push (git ls-remote se verify), form update (step-06-done, step-06 live URL).
Kahan ruki: Kahin nahi.
Kal sab se pehle: Fork sync (Sync fork, phir Fetch aur Pull origin), project knowledge mein nayi CONSTITUTION.md aur Step 07 README, phir Step 7 shuru. Step 6 ka server chalta rahe, Neon branch step-06 sirf grade hone ke baad delete.

Date: 18 Dec 2026 (sham)
Step: Step 5, Done
Aaj kya hua: Step 5 complete. git ls-remote --tags origin step-05-done se tag GitHub par confirm, git push origin step-05-done: Everything up-to-date. Skills (work-checker, practice-questions) Plugins se upload hui aur chal rahi hain. CONSTITUTION.md project knowledge mein.
Kahan ruki: Kahin nahi.
Kal sab se pehle: Fork sync (Sync fork, phir Fetch aur Pull origin), naye chat mein Step 6 README paste karna (Section 11 Resume Prompt ke saath). Neon branch step-05 grade hone ke baad delete.
```

```
Date: 18 Dec 2026
Step: Step 5
Aaj kya hua: step-05 branch mein seed kiya, Claude aur ChatGPT mein top products aa gaye, NOTES.md draft bana.
Kahan ruki: Final checks se pehle.
Kal sab se pehle: screenshots aur NOTES.md folder mein check, compare_designs test, npm run typecheck, npm test, fresh Neon branch par migrations, phir commit, tag step-05-done, push, form.
```

```
Date: 11 Dec 2026
Step: Step 5
Aaj kya hua: 004_3nf.sql chali, tables populate ho gayin.
Kahan ruki: 3NF migration ke baad.
Kal sab se pehle: 3 read-only tools (describe_schema, answer_business_question, compare_designs).
```

```
Date: 9 Dec 2026
Step: Step 5 shuru karne se pehle status check
Aaj kya hua: Step 4 confirm: step-04-auth folder mein code, NOTES.md, claude.png, claude-4.png, chatgpt.png, .dev.vars maujood. GitHub par 5 tags. Step 5 README parha aur samjha (Neon, 1NF/2NF/3NF, 3 read-only tools).
Kahan ruki: Kahin nahi. Neon account, Neon project/branches (step-05, dev) aur fork sync abhi baqi.
Kal sab se pehle: Fork sync (GitHub par Sync fork, phir Fetch aur Pull origin), Neon account aur project banana, phir naye chat mein Resume Prompt + Step 5 README + AGENTS.md "Copying a step" + step-04-auth/wrangler.jsonc paste karna.
```

```
Date: 8 Dec 2026
Step: Step 4 (auth), Done
Aaj kya hua: Step 4 complete, defence video bani, link NOTES.md mein, push, form submit. CONSTITUTION update, Step 5 README parha.
Kahan ruki: Kahin nahi.
Kal sab se pehle: Fork sync (Sync fork, phir Fetch aur Pull origin), Neon project aur branches (step-05, dev), phir Step 5 shuru (Section 7B). AGENTS.md ka "Copying a step" section aur step-04-auth/wrangler.jsonc naye chat mein paste karna.
```

```
Date: 6 Dec 2026
Step: Step 2 (tool design) final, Step 3 (resources and prompts), Done
Aaj kya hua: Step 2 ka ChatGPT test, screenshots, commit, tag step-02-done, form update. Step 3: step-02 code copy, naya KV namespace learn-mcp-step-03-notes, resource template note://{id}, prompt summarize_notes, list-changed notification (handler.notify.resourcesChanged), local Inspector aur curl test, deploy (learn-mcp-step-03.nasreen-learn.workers.dev), Claude aur ChatGPT test, NOTES.md, commit, tag step-03-done, push.
Kahan ruki: Kahin nahi. (Terminal galat folder mein tha, repo folder mein ja kar theek hua.)
Kal sab se pehle: Fork sync (Sync fork, phir Fetch aur Pull origin), phir Step 4 (auth) ka README paste karna.

Date: 5 Dec 2026
Step: Step 1 (hello world), Done
Aaj kya hua: wrangler login, deploy (nasreen-learn.workers.dev), Inspector, Claude aur ChatGPT test, screenshots, NOTES.md, commit, tag step-01-done, push, form submit.
Kahan ruki: Kahin nahi.
Kal sab se pehle: Fork sync (Sync fork, phir Fetch aur Pull origin), phir Step 2 ka README paste karna.

Date: 2 Dec 2026
Step: Setup, Step 0 shuru
Aaj kya hua: Fork, GitHub Desktop install, clone ho gaya. CONSTITUTION.md root mein rakhi.
Kahan ruki: Step 0 Check 2 (terminal versions) abhi karna hai.
Kal sab se pehle: Open in Command Prompt se 4 version commands chalana.
```

---

## 11. Resume Prompt (naye chat mein paste karna)

```
Main Panaversity ka learn-mcp bootcamp (Build and Sell MCP Apps, CCDV-F Part I)
apne fork (Nasreen1717/learn-mcp) mein kar rahi hoon. Koi deadline nahi. Main free Claude chat use kar rahi hoon (paid plan nahi), Windows,
PowerShell.

Mere rules:
- Roman Urdu mein, concise jawab, em dash nahi
- Complete ready-to-paste code files do, partial edits nahi
- Step by step terminal guidance do
- Pehle plan batao, phir code
- Code explain bhi karo, mujhe usay samajhna hai (beginner hoon)
- Main khud commit/push karti hoon (GitHub Desktop), tum nahi
- Secrets kabhi chat mein nahi, sirf .dev.vars mein
- Error aaye to main poora error paste karungi
- Stack: TypeScript, Cloudflare Workers, Better Auth + D1, Neon Postgres,
  pgvector, Zod 4, Stripe test mode

Abhi main Step __ par hoon. Meri last log entry:
[yahan CONSTITUTION.md ki last Daily Log entry paste karo]

Step ka README:
[yahan step ka README paste karo]
```

---

## 12. Agar atak jao

1. Error ka **poora text** copy karo (screenshot bhi theek hai).
2. Batao: kaunsa step, kaunsi command, kaunsi file.
3. Bootcamp repo mein pehle open issues search karo. Prompt ya link kharab ho to issue banao (title mein step ka naam, kya try kiya, key ya token kabhi paste nahi karna). Issues sirf sawal ke liye hain, kaam kabhi PR ya issue se submit nahi hota.
4. Fork sync karo, ho sakta hai fix aa chuka ho.
5. Aaj nahi hua to log likho aur kal dobara try karo.

---

## 13. Important links

- Original repo: github.com/panaversity/learn-mcp
- Mera fork: github.com/Nasreen1717/learn-mcp
- Cloudflare Workers docs, Workers KV, D1, Hyperdrive
- Neon docs (connection pooling, branching)
- Better Auth docs (MCP plugin, organization plugin)
- MCP spec version: 2026-07-28
- Costs guide: README mein "What it costs" aur "Costs and cleanup"
- Free AI tools guide: "Affordable Agentic AI Development" (README mein link)
- Submission form: https://forms.gle/u1m8F7UjDJxk3J9M6
- Submission rules: `SUBMITTING.md` (Section 15 mein khulasa)

---

## 14. End of bootcamp: final check

- [ ] Har finished step ka tag push ho chuka (tags move ya delete nahi kiye)
- [ ] Har step ki `NOTES.md` ke top par live `/mcp` URL, aur server abhi bhi chal raha hai
- [ ] Screenshots (`claude.png`, `chatgpt.png`) har step folder mein
- [ ] `NOTES.md` har step mein
- [ ] Fork mein koi secret ya `.dev.vars` push nahi hui
- [ ] `SUBMITTING.md` dobara parha
- [ ] Submission form bhara / update kiya (agar khula ho)
- [ ] Project defence video (milestone steps 4, 8, 10, 15, 18, 21): link `NOTES.md` mein aur form mein (Section 15)

---

## 15. SUBMITTING.md ka khulasa

### Form
- Link: https://forms.gle/u1m8F7UjDJxk3J9M6 (FDE Hackathon ka form bhi yahi hai)
- Meri koi deadline nahi (13 Dec 2026 guzar chuki). Dobara submit se pehle `SUBMITTING.md` ya issues mein check karo ke form abhi khula hai.
- Pehle sab push karo, phir form bharo. Form mein file upload nahi, sab fork se parha jata hai.
- Fields: naam aur contact, university, roll number ya student ID; fork URL; last completed step; us step ka live MCP URL (`https://learn-mcp-step-NN.<subdomain>.workers.dev/mcp`); defence video link (optional, sirf milestone steps par).
- **Pull request kabhi nahi** (band ho jati hai). Sawal ho to issue.

### Har finished step ke liye fork mein
- Code committed aur pushed, tag `step-NN-done`
- `claude.png` aur `chatgpt.png` step folder mein (zyada chahiye to `claude-2.png`), submission checklist ke mutabiq
- `NOTES.md`: top par live `/mcp` URL, milestone step par defence link, aakhir mein 3 reflection lines

### Deploy
- **Cloudflare:** har step ka apna Worker `learn-mcp-step-NN`, taake step 2 deploy karne se step 1 replace na ho
- **Neon:** step 5 se har step ki apni branch (`step-05`, `step-06`...), pehla prompt khud banata hai. Grade ke baad delete kar sakti hoon.
- **Claude aur ChatGPT:** deployed server ko custom connector / custom MCP server ki tarah add karna

### Grading (har step 10 mein se, **pass 7**)
Grader dekhta hai: `step-NN-done` tag ka code, screenshots, live server (aakhri step ke liye form wala URL, pehle steps ke liye `NOTES.md` wala).

| Criterion | Marks | Check |
|---|---|---|
| Works in Claude | 2 | Tools claude.ai ya Desktop mein chalein, `claude.png` |
| Works in ChatGPT | 2 | Custom MCP server ki tarah, `chatgpt.png`. Unsupported extension ho to `NOTES.md` mein status aur fallback |
| Builds what the step asks | 2 | "What you will build" aur "Submission checklist" sab maujood |
| Design aur code quality | 1 | Saaf tool names, descriptions, schemas, annotations, recoverable errors, Worker memory mein state nahi |
| Security aur tenant isolation | 2 | Koi secret git mein nahi, inputs validate, har data access signed-in user aur company tak scoped (step 4 se). Step 7 se cross-tenant suite pass |
| NOTES.md | 1 | Apne alfaaz mein kya banaya, choices, kaise chalana, plus 3 reflection lines |

### Project defence (steps 4, 8, 10, 15, 18, 21)
- Milestone steps par defence **pass/fail** hai. Defence ke baghair step pass nahi, chahe marks kitne bhi hon. Fail defence ek baar dobara record ho sakti hai.
- Screen recording, apni awaaz mein, **max 5 min** (capstone 10 min). Link jo bina sign-in khule (unlisted YouTube, Loom, shared Google Drive). Link `NOTES.md` mein aur form mein.
- 4 cheezein apne alfaaz mein:
  1. **It works:** step Claude ya ChatGPT mein chalta hua, 1 minute se kam
  2. **One tool, end to end:** tag ka code khol kar ek tool call input schema se auth aur tenant context se data tak, aur wapas model tak follow karna
  3. **One tenant-isolation decision:** company kahan se aati hai (tool input se **kabhi nahi**), kya doosri company ka data rokta hai, kaunsa test prove karta hai. Step 4 mein: user ki company kaise chuni jati hai aur notes ki keys kaise scope hoti hain.
  4. **One change you made:** AI ne kuch propose kiya jo maine badla, refuse kiya ya fix kiya, aur kyun
- **Script parh kar nahi, bol kar.** Grader kisi bhi student se random live defence bhi maang sakta hai.

### Capstone (step 21), 20 mein se, **pass 14** (pehle 10 mein se kam az kam 7)
Upar ke 10 marks plus 10 aur: requirements table ki har **Core** row (3), justified extras bina client need ke technology ke (2), evaluation results (2), `CLIENT.md` acceptance tests ke saath (1), architecture aur handover notes (1), demo video 3 min (1). Demo client ko product dikhata hai, defence grader ko code samjhati hai (alag, 10 min). `NOTES.md` mein required-reading paragraph bhi chahiye ("Sell the work, not the software" aur uske baad 3 pages parh kar: pehle kaunsi service, kisko, kis price per result). Is ke marks nahi, lekin iske baghair capstone incomplete.

### Automatic fail (step ya capstone)
Cross-tenant leak (ya step 20 se doosri company ka plan ya usage badalna), rotate na ki hui committed secret, URL par server na milna, doosre student ka code. Capstone par billing ho to ek company ka doosri ka plan ya charge ban jana bhi.

### Secret commit ho jaye to
Foran **rotate** karo (nayi key ya password). Commit delete karna kaafi nahi, fork public hai. Secrets `wrangler secret put` se, local `.dev.vars` mein. `.gitignore` ki `.dev.vars`, `node_modules/`, `.wrangler/` lines mat hatana.

---

## 16. Naye updates (short)

### Semester plan (15 classes, har class ko ek work unit samjho)
| Class | Steps | Class | Steps |
|---|---|---|---|
| 1 | 00, 01 | 9 | 11, 12 |
| 2 | 02, 03 | 10 | 13, 14, 15 (defence) |
| 3 | 04 (defence) | 11 | 16 |
| 4 | 05 (Done) | 12 | 17, 18 (defence) |
| 5 | 06 (Done) | 13 | 19, 20 |
| 6 | 07 (abhi yahan) | 14 | 21 (capstone, defence) |
| 7 | 08 (defence) | 15 | 22, 23, 24 |
| 8 | 09, 10 (defence) | | |

Time kam ho to sirf extra cheezein chhoro (extra quiz, extra mocks). Test, checklist, cross-tenant suite, ChatGPT test, defence aur reflection kabhi nahi.

### Free route
- Claude Code ki jagah OpenCode ya Codex (free) local clone mein chal sakte hain. Commit aur push phir bhi main karungi.
- Chhote pieces, har ek ke baad typecheck aur test. AI ke "done" par yaqeen nahi.
- Free claude.ai mein ek custom connector: naya lagane se pehle purana hatao.
- Jo free mein na ho sake, uska substitute `NOTES.md` mein likho.

### 2 skills
- **work-checker:** commit se pehle "check step NN". Files, NOTES.md, secrets, tenant rules aur tests dekhta hai. Ye grade nahi deta.
- **practice-questions:** "step NN practice questions". Ek ek sawal, pehle mera jawab, phir verdict. Mock timed hota hai.

### Grading (yaad rakhna)
- Har step 10 mein se, pass 7. Fail step zyada se zyada 2 baar resubmit (naya tag `-v2`, `-v3`).
- Steps 22 se 24 pass/fail, `work/` folder ke saboot par.
- Deploy ya secret command step README ke mutabiq (`cf` ya `wrangler`).

## 17. Naye chat mein kya dena hai
1. Ye file (project knowledge mein ho to dobara dene ki zaroorat nahi; session ke baad wahan purani file replace karo)
2. Current step ki `README.md`
3. Related code file ya poora error

Session ke end mein sirf Section 9 (Tracker) aur Section 10 (Log) update karo.

---

## 18. Mere copy-paste prompts (yaad rakhne ki zaroorat nahi)

### A) Project Instructions (har naye project mein ek baar paste karna)

```
Context mein CONSTITUTION.md parho. Progress Tracker aur latest Daily Log dekh kar agla chhota task batao. Pehle plan, phir complete files. File ke rules follow karo. Roman Urdu mein concise jawab do, em dash nahi.
```

### B) Kaam continue karne ka prompt (naye chat ya doosre account mein)

Saath mein current step ka `README.md`, related code file ya poora error bhi dena.

```
Daily Log ki latest entry se kaam continue karo. Agla chhota task batao.
```
