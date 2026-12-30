// The checks a recipe must pass before it is shared. No Deno or npm imports,
// so the app's Jest tests can cover it.

import { findFlagged, type ModerationClient } from "../_shared/moderation.ts";
import { findRawPoultry, findTagConflicts, findUndercookedPoultry, findUnsafe } from "../_shared/safety.ts";

export type SharedRecipe = { title: string; ingredients: unknown; instructions: unknown; dietary_tags?: unknown };

// Old rows were saved before the database checked their shape.
const textList = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((s): s is string => typeof s === "string") : [];

export type Refusal = { error: string; reason: string };

/** Why the recipe may not be shared, or null. Throws if moderation cannot be reached. */
export async function checkRecipe(
  client: ModerationClient,
  recipe: SharedRecipe,
  image?: string,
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
  // Tags can be set by anyone calling the API, so hold the recipe to what it claims.
  const conflict = findTagConflicts(ingredients, textList(recipe.dietary_tags));
  if (conflict) {
    return {
      error: `This recipe can't be shared as ${conflict} because of its ingredients.`,
      reason: `tag conflict: ${conflict}`,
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

  const text = [recipe.title, ...ingredients, ...instructions].join("\n");
  const flagged = await findFlagged(client, text, image);
  if (flagged) {
    return {
      error: "This recipe can't be shared because of its content.",
      reason: `moderation: ${flagged}`,
    };
  }
  return null;
}
