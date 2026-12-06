https://learn-mcp-step-03.nasreen-learn.workers.dev/mcp

# Step 3: Resources and Prompts

## Kya banaya
Step 2 ka notes server, ab har note ek resource bhi hai (`note://{id}`, resource template ke saath) aur ek prompt `summarize_notes` (optional `tag`). Tools wese hi hain (list_notes, get_note, create_note, delete_note). Notes KV mein hain, naya namespace `learn-mcp-step-03-notes`.

## Tool, resource ya prompt?
- list_notes, get_note, create_note, delete_note: tools, kyunke model khud chunta hai.
- note://{id}: resource, kyunke ye fixed address par data hai jo app ya user attach karta hai.
- summarize_notes: prompt, kyunke user menu se chunta hai.

## Prompts kam kyun use hote hain
(yahan apne alfaaz mein likho: prompt user pick karta hai, skill (Step 10) model khud load karta hai.)

## Claude aur ChatGPT
- Claude: (kya dikha: resource attach, prompt menu, summary)
- ChatGPT: (kya dikha, resources/prompts dikhe ya nahi)

## Kya baqi hai
"List-changed notification add ki (handler.notify.resourcesChanged()), curl se test ki."

Practice: 1 _, 2 _, 3 _, 4 _, 5 _, 6 _, 7 _, 8 _, 9 _, 10 _

## Reflection
1. Maine seekha: MCP k three primitives hain.tool ko model select krta hai.Resources ko app ya user attach krta hai.aur promt ko user menu se select krta hai. mere notes ab teeno methods se mil skate hain
2. Mushkil ye tha aur aise solve hua: Pehle terminal ghalat folder men tha aur robocopy failed hoa tu repo folder men ja kr phir se run kia. Inspector men resources list khali thi. refresh krne se aa gai.
3. Agla main khud seekhungi: List change notification kese kam krti hai aur skills prompts se better kis trha hain.