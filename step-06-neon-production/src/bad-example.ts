// BAD DESIGN: sirf comparison ke liye. Ye server mein register nahi hota.
// Is tool mein wo sab ghalatiyan hain jo model ko confuse karti hain.
import { z } from "zod";

export const badTool = {
  name: "notes", // vague naam: list ho, get ho, ya delete?
  // description hai hi nahi, model ko pata nahi kab call kare
  inputSchema: z.object({
    action: z.string(), // enum nahi, model kuch bhi likh dega
    data: z.any(), // koi structure nahi, koi limit nahi
  }),
  // koi annotations nahi: host ko pata nahi ke delete bhi hota hai
  handler: async ({ action, data }: { action: string; data: unknown }) => {
    if (action === "del") {
      throw new Error("ERR_404"); // opaque error, model kuch nahi kar sakta
    }
    return JSON.stringify(data); // sirf text, koi structured output nahi
  },
};