// Pure input/output validation for generate-recipe.
// No Deno or npm imports, so the app's Jest tests can cover it too.

export const MEAL_TYPES = ["breakfast", "lunch", "dinner", "snack"] as const;
export const COMPLEXITIES = ["easy", "medium", "hard"] as const;
export const DIETARY_TAGS = [
  "vegetarian",
  "vegan",
  "gluten-free",
  "dairy-free",
  "egg-free",
  "nut-free",
  "peanut-free",
  "soy-free",
  "fish-free",
  "shellfish-free",
  "sesame-free",
] as const;
export type DietaryTag = (typeof DIETARY_TAGS)[number];
export const MAX_INGREDIENTS_LENGTH = 1000;
export const MIN_SERVINGS = 1;
export const MAX_SERVINGS = 12;

export type GenerateInput = {
  ingredients: string;
  mealType: (typeof MEAL_TYPES)[number];
  complexity: (typeof COMPLEXITIES)[number];
  servings: number;
  dietaryTags: DietaryTag[];
};

export type GeneratedRecipe = {
  title: string;
  est_time_minutes: number | null;
  servings: number;
  calories: number | null;
  macros: { protein: number | null; carbs: number | null; fat: number | null } | null;
  ingredients: string[];
  instructions: string[];
  meal_type: string;
  complexity: string;
  dietary_tags: DietaryTag[];
};

export type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

export const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

function pick<T extends string>(raw: unknown, allowed: readonly T[], fallback: T): T | null {
  if (raw === undefined || raw === null || raw === "") return fallback;
  if (typeof raw !== "string") return null;
  const value = raw.toLowerCase() as T;
  return allowed.includes(value) ? value : null;
}

export function parseInput(body: unknown): Parsed<GenerateInput> {
  if (!isRecord(body)) return { ok: false, error: "Invalid request body." };

  const ingredients = typeof body.ingredients === "string" ? body.ingredients.trim() : "";
  if (!ingredients) return { ok: false, error: "Please enter at least one ingredient." };
  if (ingredients.length > MAX_INGREDIENTS_LENGTH) {
    return { ok: false, error: `Ingredients must be under ${MAX_INGREDIENTS_LENGTH} characters.` };
  }

  const mealType = pick(body.mealType, MEAL_TYPES, "dinner");
  if (!mealType) return { ok: false, error: "Unknown meal type." };

  const complexity = pick(body.complexity, COMPLEXITIES, "easy");
  if (!complexity) return { ok: false, error: "Unknown complexity." };

  const servings = body.servings === undefined ? 2 : body.servings;
  if (
    typeof servings !== "number" || !Number.isInteger(servings) ||
    servings < MIN_SERVINGS || servings > MAX_SERVINGS
  ) {
    return {
      ok: false,
      error: `Servings must be a whole number from ${MIN_SERVINGS} to ${MAX_SERVINGS}.`,
    };
  }

  // Older versions of the app do not send tags.
  const tags = body.dietaryTags ?? [];
  if (!Array.isArray(tags) || !tags.every((t) => DIETARY_TAGS.includes(t))) {
    return { ok: false, error: "Unknown dietary requirement." };
  }
  const dietaryTags = [...new Set<DietaryTag>(tags)];

  return { ok: true, value: { ingredients, mealType, complexity, servings, dietaryTags } };
}

// The same limits as the recipes table constraints, so a generated recipe can be saved.
export const MAX_TITLE_LENGTH = 200;
export const MAX_INGREDIENTS_BYTES = 20_000;
export const MAX_INSTRUCTIONS_BYTES = 40_000;
const MAX_COUNT = 100_000;

// Columns in the recipes table are integers, so round and drop nonsense values.
export const toCount = (v: unknown): number | null =>
  typeof v === "number" && v >= 0 && v <= MAX_COUNT ? Math.round(v) : null;

// Size as Postgres stores a jsonb list: ["a", "b"].
export const jsonbBytes = (items: string[]) =>
  items.reduce((total, s) => total + new TextEncoder().encode(JSON.stringify(s)).length + 2, 0);

export const toStrings = (v: unknown): string[] =>
  Array.isArray(v)
    ? v.filter((s): s is string => typeof s === "string").map((s) => s.trim()).filter(Boolean)
    : [];

/** Turns the model's reply into a recipe, or null if it is unusable. */
export function parseRecipe(content: string, input: GenerateInput): GeneratedRecipe | null {
  let raw: unknown;
  try {
    raw = JSON.parse(content);
  } catch {
    return null;
  }
  if (!isRecord(raw)) return null;

  const title = typeof raw.title === "string" ? raw.title.trim() : "";
  const ingredients = toStrings(raw.ingredients);
  const instructions = toStrings(raw.instructions);
  if (!title || !ingredients.length || !instructions.length) return null;
  if (
    [...title].length > MAX_TITLE_LENGTH ||
    jsonbBytes(ingredients) > MAX_INGREDIENTS_BYTES ||
    jsonbBytes(instructions) > MAX_INSTRUCTIONS_BYTES
  ) {
    return null;
  }

  const macros = isRecord(raw.macros)
    ? {
      protein: toCount(raw.macros.protein),
      carbs: toCount(raw.macros.carbs),
      fat: toCount(raw.macros.fat),
    }
    : null;

  return {
    title,
    ingredients,
    instructions,
    est_time_minutes: toCount(raw.est_time_minutes),
    calories: toCount(raw.calories),
    macros,
    servings: input.servings,
    meal_type: input.mealType,
    complexity: input.complexity,
    dietary_tags: input.dietaryTags,
  };
}
