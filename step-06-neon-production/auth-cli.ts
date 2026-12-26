import { DatabaseSync } from "node:sqlite";
import { createAuth } from "./src/auth";

// Sirf tables ka SQL banane ke liye. Khali in-memory database, asli secret nahi.
export const auth = createAuth(
  new DatabaseSync(":memory:"),
  "cli-only-not-a-real-secret-0123456789",
  "http://localhost:8787",
);