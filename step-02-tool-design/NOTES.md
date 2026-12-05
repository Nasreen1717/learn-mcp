https://learn-mcp-step-02.nasreen-learn.workers.dev/mcp

# Step 2: Tool Design (notes server)

## Maine kya banaya
Ek notes server jis mein 4 tools hain: list_notes, get_note, create_note, delete_note. Notes Cloudflare KV mein save hote hain. ...

## Mere design ke faisle
- list_notes sirf chhoti summary deta hai, poora text get_note se milta hai, kyun k saare notes aik sath bhejhne se model ka context fill ho jata hai. Is liye sirf aik note parthna better option hai.
- Ghalat id par error throw nahi karta, model ko batata hai ke list_notes chalao, kyun k crash se model attak jata hai aur message se wo khud sahi raasta bana leta hai. 
- delete_note par destructiveHint hai, kyun k ye note hamesha k liye hata deta hai. is se claude user se poch sakta hai.
- Notes KV mein hain, Worker ki memory mein nahi, kyun k har request per server naya banata hai. agr memory men hota tu kho jata.

## Kaise chalana hai
npm install, npm test, npm run dev, npx wrangler deploy

## Claude aur ChatGPT
Dono mein chalta hai (claude.png, chatgpt.png). ...

## Reflection
1. Kya seekha: acha tool design means chota tool pehle,detail baad men. aur ghalti pr aisa message jo model ko next qadam batae. 
2. Kya mushkil tha aur kaise solve hua: Wrangler ne ghalti se ek ghalt kv binding (clsGet_Content_wranglerjsonc) wrangler.jsonc men jod di thi, main ne wo file kholi us men se extra block delete kia phir typecheck dobara chalaya.
3. Agla kya khud seekhungi: Step-3 men resources aur prompt aur ye k kab tool ko bheje resources use krne chahyen.