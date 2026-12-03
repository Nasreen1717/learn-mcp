# Step 00: Readiness Check

## Tool versions
- node: v24.23.0
- npm: 11.21.3
- git: 2.52.0.windows.1
- wrangler: 4.170.0

## Checks

| Check | Passed? | What I read |
|-----|---|---|
| 1. Git and GitHub |Yes | I have both |
| 2. The terminal | Yes | I ran all commands and checked their versions |
| 3. Reading TypeScript | Yes | I did |
| 4. HTTP, JSON and APIs | Yes | curl.exe se status code, content-type aur default_branch dekha  |
| 5. SQL basics | Yes | I checked |
| 6. Keeping secrets safe | Yes | .gitignore mein .dev.vars dhunda tha |
| 7. Claude project | Skipped | Free chat use kar rahi hoon, Projects available nahi |

## Mere jawab
- Check 2: nayi window mein `echo` kuch kyun nahi dikhata? (Check 2: `$env:STOCKROOM_ENV = "dev"` variable sirf usi PowerShell window mein set hota hai. Nayi window naya process hai, is liye usmein ye variable nahi hota aur `echo` kuch nahi dikhata.)
- Check 3: `checkStock` ke 3 sawal
  1. `checkStock({ sku: "A-1", quantity: 2.5 }, url)` kya return karega aur kyun?
     Jawab: { ok: false, message: "sku and a positive whole quantity are required" } jawab ghalat aye ga q k value points men nhi honi chahye.
  2. `fetch` se pehle `await` kyun hai?
     Jawab: fetch ek promise deta hai (jawab abhi aaya nahi hota). await rukta hai jab tak response aa na jaye, tab agli line use karti hai. await thori der wait krwa kr jawab deta hai.
  3. Stock service 404 de to kya return hoga?
     Jawab:{ ok: false, message: "Stock service answered 404" } jab web page nhi milta tu 404 ka error ata hai.
- Check 5: `WHERE` aur `GROUP BY` mein kya farq hai, aur Lahore Traders kyun nahi aaya? (Farq: WHERE rows ko chhanta hai (jo condition poori na kare wo nikal jati hain). GROUP BY bachi hui rows ko naam ke hisaab se groups mein jorta hai taake SUM har group ka total de.

Lahore Traders kyun nahi aaya: uska sirf ek order tha (50), aur WHERE o.total > 100 ne wo pehle hi nikal diya. Grouping se pehle uski koi row bachi hi nahi, isliye wo result mein nazar hi nahi aata.)

## Reflection

1. Kya seekha: Commit, tag aur push ka poora flow, ke environment variable sirf usi terminal window mein rehta hai, aur ke secret `.dev.vars` mein jata hai aur galti se push ho jaye to pehle key rotate karni hai.
2. Kya mushkil tha aur kaise solve hua: Claude Projects free plan mein nahi hain, to README ka tareeqa nahi chal sakta tha. Maine free chat use karne ka faisla likha aur Check 7 isi tareeqe se skip kiya.
3. Agla kya khud seekhungi: Cloudflare Worker aur `createMcpHandler` kaise kaam karte hain, aur server ko stateless rakhne ka matlab Step 1 mein practically samajhna.