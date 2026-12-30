// Cleans and checks a name before other users can see it. No Deno or npm imports,
// so the app's Jest tests can cover it.

import { findFlagged, type ModerationClient } from "../_shared/moderation.ts";

const MAX_LENGTH = 50;
// Names that could pass as the app or its staff. Look-alike letters are not caught.
const RESERVED = /pocket[^\p{L}\p{N}]*chef|\b(admin|administrator|moderator|official|support|staff)\b/iu;

/** The name without control, invisible or direction-changing characters. Empty if nothing readable is left. */
export function cleanName(input: string): string {
  const text = input
    .normalize("NFKC")
    .replace(/\s+/g, " ")
    .replace(/[\p{Cc}\p{Cf}\p{Default_Ignorable_Code_Point}]/gu, "")
    .replace(/ {2,}/g, " ")
    .trim();
  if (!/[\p{L}\p{N}\p{S}]/u.test(text)) return "";
  return [...text].slice(0, MAX_LENGTH).join("").trim();
}

export type Refusal = { error: string; reason: string };

/** Why a cleaned name may not be shown, or null. Throws if moderation cannot be reached. */
export async function checkName(client: ModerationClient, name: string): Promise<Refusal | null> {
  if (RESERVED.test(name)) {
    return { error: "That name is reserved. Choose another.", reason: "reserved name" };
  }
  const flagged = await findFlagged(client, name);
  if (flagged) return { error: "That name isn't allowed. Choose another.", reason: `moderation: ${flagged}` };
  return null;
}
