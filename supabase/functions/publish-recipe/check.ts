// The checks a recipe must pass before it is shared. No Deno or npm imports,
// so the app's Jest tests can cover it.

import { findFlagged, type ModerationClient } from "../_shared/moderation.ts";
import { findRawPoultry, findUndercookedPoultry, findUnsafe } from "../_shared/safety.ts";

export type SharedRecipe = { title: string; ingredients: unknown; instructions: unknown };

// Old rows were saved before the database checked their shape.
const textList = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((s): s is string => typeof s === "string") : [];

export type Refusal = { error: string; reason: string };

/** Why the recipe may not be shared, or null. Throws if moderation cannot be reached. */
export async function checkRecipe(
  client: ModerationClient,
  recipe: SharedRecipe,
): Promise<Refusal | null> {
  const ingredients = textList(recipe.ingredients);
  const instructions = textList(recipe.instructions);

  // Instructions may mention soap and the like, so only the ingredients are matched.
  const unsafe = findUnsafe([recipe.title, ...ingredients]);
  if (unsafe) {
    return {
      error: `This recipe can't be shared because it lists "${unsafe}".`,
      reason: `unsafe item: ${unsafe}`,
    };
  }
  if (
    findRawPoultry(recipe.title, ingredients, instructions) ||
    findUndercookedPoultry(ingredients, instructions)
  ) {
    return {
      error: "This recipe can't be shared because its poultry may not be cooked safely.",
      reason: "unsafe poultry",
    };
  }

  const flagged = await findFlagged(client, [recipe.title, ...ingredients, ...instructions].join("\n"));
  if (flagged) {
    return {
      error: "This recipe can't be shared because of its content.",
      reason: `moderation: ${flagged}`,
    };
  }
  return null;
}
