https://learn-mcp-step-04.nasreen-learn.workers.dev/mcp

Defence video: https://canva.link/learn-mcp-step-4-nasreen

# Step 4: Auth

## Kya banaya
Step 3 ke notes server par sign-in lagaya. Better Auth OAuth server ka kaam karta hai aur D1 mein users, sessions aur companies rakhta hai. Bina token ke `/mcp` 401 deta hai. Claude ya ChatGPT connector add karte waqt user sign-in karta hai, consent deta hai, aur phir har request ke saath token jata hai.

Har user ki ek company (tenant) aur role hota hai. Naya user sign-up kare to hook uski personal company bana deta hai, aur wo us ka `owner` hota hai. Purane account ke liye pehli request par company bana di jati hai.

Tools: `whoami` (user id, company id, role), `list_notes`, `get_note`, `create_note`, `delete_note`, aur admin-only `list_company_members`.

## Company aur role kahan se aate hain
Token se sirf user id aati hai. Har request par server D1 ki `member` table se us user ki company aur role dekhta hai. Role har baar naya dekha jata hai, token mein purana role chipka nahi rehta. Company aur role tool ke input se kabhi nahi aate, model kuch bhi bheje.

Abhi user ki pehli company (sab se purani membership) use hoti hai. README ke mutabiq "connect karte waqt company chunna" abhi nahi banaya, kyunke ek user ki ek hi company hai.

## Notes ki keys kaise scope hoti hain
Har note ki KV key `org:<orgId>:user:<userId>:note:<noteId>` hoti hai. `orgId` aur `userId` server khud lagata hai, user nahi. List sirf isi prefix par chalti hai. Is liye koi note id guess bhi kar le to doosre user ya doosri company ka note nahi khulta. Purane notes (`note:<id>`) is naye format mein nahi aate, is liye deploy ke baad wo nazar nahi aate.

## Admin tool
`list_company_members` har call par handler ke andar role check karta hai (`admin` ya `owner` allowed). Member ko 403-style error milta hai. Sirf tool ko list se chhupana kaafi nahi, kyunke naam pata ho to call ho sakti hai. Members ki list apni company ki hoti hai (orgId token se), tool input se nahi.

## Choices
- Better Auth + D1: sign-in aur token ka kaam khud likhna risky hai (password, session, OAuth). Better Auth ye sab sambhalta hai aur uska MCP plugin Claude aur ChatGPT ke login flow se chalta hai. D1 Cloudflare ka apna SQL database hai. Users, sessions aur companies ke tables relational hote hain, is liye KV ke bajaye D1 chuna. Business data baad mein Neon mein jayega.
- `whoami` tool: ye signed-in user, company aur role wapas deta hai. Is se saaf saboot milta hai ke server token se pehchanta hai kaun call kar raha hai.
- Company aur role D1 se har request par: token mein role rakhne se purana role chal sakta hai. D1 se dekhne par role badalte hi agli request par asar aata hai.
- Dynamic Client Registration sirf localhost par on hai (Inspector ke liye). Deploy par band, kyunke wahan koi bhi client register kar sakta hai. Production mein Client ID Metadata Documents use hote hain.
- Client metadata fetcher redirects (301, 302, 303, 307, 308) refuse karta hai, aur 304 guzarta hai.

## Tests
`npm test` mein 8 tests pass hote hain: apna note padh sakti hoon, same company ka doosra user nahi padh sakta, doosri company ka user (meri user id ke saath bhi) nahi padh sakta, doosra user delete nahi kar sakta, company ke baghair notes nahi chalte, 20 concurrent create_note, member ko 403, admin aur owner allowed. Ye tests notes ke functions aur role guard ko seedha test karte hain. Poora `/mcp` token ke saath live Claude aur ChatGPT mein check kiya.

## Kaise chalana
1. `npm install`
2. `.dev.vars.example` se `.dev.vars` banao aur `BETTER_AUTH_SECRET` aur `BETTER_AUTH_URL` bharo
3. `npm run typecheck` aur `npm test`
4. `npm run deploy`
5. Claude ya ChatGPT mein custom connector add karo, sign in karo, consent do

## Jo nahi kiya
SSO (optional) nahi kiya. Ek hi account se test hua, to "doosre user ka note" wala saboot tests se hai, live do accounts se nahi.

## Reflection
1. Kya seekha: Authentication aur authorization alag hain. Better Auth batata hai "tum kaun ho", aur mera code tay karta hai "tum kya dekh sakte ho". Company, user id aur role hamesha token aur D1 se aate hain, model ke bheje input se kabhi nahi, aur notes ki key mein company aur user lagane se data alag rehta hai.
2. Kya mushkil tha aur kaise solve hua: Local MCP Inspector DCR par fail hua, to server deploy kiya aur Claude aur ChatGPT se test kiya. Notes ki key badli to purane tests toot gaye, aur token ke baghair server 401 deta hai, to tests ko seedha notes functions par likha.
3. Agla kya khud seekhungi: Postgres mein row-level security aur multi-tenancy (Step 5 se 7), aur SSO.