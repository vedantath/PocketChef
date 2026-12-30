// Validation for recipe edits. The app uses it too, so both agree on what changed.
// No Deno or npm imports.

import {
  DIETARY_TAGS,
  type DietaryTag,
  isRecord,
  jsonbBytes,
  MAX_INGREDIENTS_BYTES,
  MAX_INSTRUCTIONS_BYTES,
  MAX_TITLE_LENGTH,
  type Parsed,
  toCount,
  toStrings,
} from "../generate-recipe/recipe.ts";

export type Nutrition = {
  calories: number | null;
  macros: { protein: number | null; carbs: number | null; fat: number | null } | null;
};
export type RecipeText = {
  title: string;
  ingredients: string[];
  instructions: string[];
  dietary_tags: DietaryTag[];
};
export type RecipeEdit = RecipeText & Nutrition & {
  /** The revision the edit started from. */
  revision: number;
  tagsConfirmed: boolean;
};
/** A stored recipe. Old rows may not have the expected shape. */
export type StoredText = {
  title: string;
  ingredients: unknown;
  instructions: unknown;
  dietary_tags?: unknown;
};

/** One entry per non-blank line. */
export const toLines = (text: string) => text.split("\n").map((s) => s.trim()).filter(Boolean);

export function parseIngredients(raw: unknown): Parsed<string[]> {
  const ingredients = toStrings(raw);
  if (!ingredients.length) return { ok: false, error: "Add at least one ingredient." };
  if (jsonbBytes(ingredients) > MAX_INGREDIENTS_BYTES) {
    return { ok: false, error: "The ingredients are too long." };
  }
  return { ok: true, value: ingredients };
}

export function parseText(body: unknown): Parsed<RecipeText> {
  if (!isRecord(body)) return { ok: false, error: "Invalid request body." };

  const title = typeof body.title === "string" ? body.title.trim() : "";
  if (!title) return { ok: false, error: "Add a title." };
  if ([...title].length > MAX_TITLE_LENGTH) {
    return { ok: false, error: `The title must be under ${MAX_TITLE_LENGTH} characters.` };
  }
  const ingredients = parseIngredients(body.ingredients);
  if (!ingredients.ok) return ingredients;
  const instructions = toStrings(body.instructions);
  if (!instructions.length) return { ok: false, error: "Add at least one step." };
  if (jsonbBytes(instructions) > MAX_INSTRUCTIONS_BYTES) {
    return { ok: false, error: "The steps are too long." };
  }
  const tags = body.dietary_tags;
  if (!Array.isArray(tags) || !tags.every((t) => DIETARY_TAGS.includes(t))) {
    return { ok: false, error: "Unknown dietary requirement." };
  }
  return {
    ok: true,
    value: {
      title,
      ingredients: ingredients.value,
      instructions,
      dietary_tags: [...new Set<DietaryTag>(tags)],
    },
  };
}

export function parseNutrition(raw: unknown): Nutrition {
  const source = isRecord(raw) ? raw : {};
  const m = isRecord(source.macros) ? source.macros : {};
  const macros = { protein: toCount(m.protein), carbs: toCount(m.carbs), fat: toCount(m.fat) };
  return {
    calories: toCount(source.calories),
    macros: Object.values(macros).some((v) => v !== null) ? macros : null,
  };
}

export function parseEdit(body: unknown): Parsed<RecipeEdit> {
  const text = parseText(body);
  if (!text.ok) return text;
  const { revision, tagsConfirmed } = body as Record<string, unknown>;
  if (!Number.isInteger(revision)) return { ok: false, error: "Invalid request body." };
  return {
    ok: true,
    value: {
      ...text.value,
      ...parseNutrition(body),
      revision: revision as number,
      tagsConfirmed: tagsConfirmed === true,
    },
  };
}

const same = (a: string[], b: string[]) => a.length === b.length && a.every((v, i) => v === b[i]);

/** Which parts of the edit differ from the stored recipe. */
export function diffRecipe(current: StoredText, edit: RecipeText) {
  const ingredients = !same(toStrings(current.ingredients), edit.ingredients);
  const tags = !same(toStrings(current.dietary_tags).sort(), [...edit.dietary_tags].sort());
  const any = ingredients || tags || current.title.trim() !== edit.title ||
    !same(toStrings(current.instructions), edit.instructions);
  return { ingredients, tags, any };
}
