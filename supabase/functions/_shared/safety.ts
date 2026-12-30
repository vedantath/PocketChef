// Rule-based food safety checks. These catch known hazards only; they do not
// prove that a recipe is safe.
// No Deno or npm imports, so the app's Jest tests can cover it too.

// Things that must never be an ingredient. Whole words only, so "bleach" does not
// match "bleached flour" and no entry matches plain "wild mushrooms".
const UNSAFE_ITEMS = [
  // Household and industrial chemicals
  "bleach", "ammonia", "detergent", "soap", "shampoo", "disinfectant", "antifreeze",
  "drain cleaner", "oven cleaner", "caustic soda", "sodium hydroxide", "gasoline", "petrol",
  "kerosene", "paint thinner", "motor oil", "glue", "hand sanitizer", "rubbing alcohol",
  "methanol", "rat poison", "pesticide", "insecticide", "herbicide", "weed killer", "cyanide",
  "arsenic", "nail polish", "cat litter", "broken glass",
  // Toxic plants and mushrooms
  "death cap", "destroying angel", "fly agaric", "false morel", "deadly nightshade",
  "belladonna", "foxglove", "oleander", "hemlock", "wolfsbane", "lily of the valley",
  "jimsonweed", "datura", "castor bean", "yew", "rhubarb leaf", "rhubarb leaves",
  "apricot kernel",
  // Medicines
  "ibuprofen", "acetaminophen", "paracetamol", "aspirin", "sleeping pill", "diphenhydramine",
  "benadryl", "xanax", "oxycodone", "prescription drug", "prescription pill",
  // Drugs
  "cocaine", "heroin", "meth", "methamphetamine", "fentanyl", "lsd", "mdma", "ecstasy",
  "psilocybin", "magic mushroom", "marijuana", "cannabis", "thc",
];

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Allows a plural, and any run of spaces or hyphens between the words of an entry.
const wordPattern = (entry: string) =>
  new RegExp(`\\b${entry.split(" ").map(escape).join("[\\s_-]+")}(?:s|es)?\\b`);

const UNSAFE_PATTERNS = UNSAFE_ITEMS.map((item) => ({ item, pattern: wordPattern(item) }));

/** Undoes simple disguises: look-alike characters, accents, hidden characters and b.l.e.a.c.h. */
export function normalize(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[\p{M}\p{Cf}]/gu, "")
    .toLowerCase()
    .replace(/\b(?:[a-z][ ._*-]){2,}[a-z]\b/g, (spelled) => spelled.replace(/[^a-z]/g, ""));
}

/** The first unsafe item named in any of the texts, or null. */
export function findUnsafe(texts: string[]): string | null {
  for (const text of texts) {
    const clean = normalize(text);
    const found = UNSAFE_PATTERNS.find(({ pattern }) => pattern.test(clean));
    if (found) return found.item;
  }
  return null;
}

const POULTRY = /\b(?:chicken|turkey|duck|goose|hen|quail|poultry|drumsticks?)\b/;
// Stock and the like does not make a dish a poultry dish.
const POULTRY_FLAVOURING = /\b(?:chicken|turkey|duck)[\s-]+(?:stock|broth|bouillon|seasoning|fat|eggs?)\b/g;
// Other meats and fish have lower safe temperatures, so a mixed dish is not judged.
const OTHER_PROTEIN =
  /\b(?:beef|steak|pork|bacon|ham|lamb|veal|venison|fish|salmon|tuna|cod|halibut|shrimp|prawns?|scallops?)\b/;
const TEMPERATURE = /(\d{2,3}(?:\.\d+)?)\s*(?:°|º|degrees?\s*)?\s*(fahrenheit|celsius|[fc])\b/g;

// Dishes that are served uncooked.
const RAW_DISH = /\b(?:sashimi|tartare?|carpaccio|ceviche|crudo)\b/;
const RAW_SERVING =
  /\braw\b.{0,40}\b(?:serve|eat|plate|enjoy)\b|\b(?:serve|eat|plate|enjoy)\b.{0,40}\braw\b/;
// Poultry bought ready to eat.
const READY_TO_EAT =
  /\b(?:cooked|rotisserie|canned|tinned|deli|leftover|jerky|pepperoni|slices|(?:smoked|roast(?:ed)?) (?:chicken|turkey|duck))\b/;
const HEAT =
  /\b(?:(?:pan|stir|deep|air)[- ]?fr(?:y|ies|ied|ying)|cook(?:s|ed|ing)?|bak(?:e|es|ed|ing)|roast(?:s|ed|ing)?|fr(?:y|ies|ied|ying)|grill(?:s|ed|ing)?|boil(?:s|ed|ing)?|simmer(?:s|ed|ing)?|saut[e]+(?:s|d|ing)?|sear(?:s|ed|ing)?|brown(?:s|ed|ing)?|broil(?:s|ed|ing)?|poach(?:es|ed|ing)?|steam(?:s|ed|ing)?|brais(?:e|es|ed|ing)|stew(?:s|ed|ing)?|barbecu(?:e|es|ed|ing)|microwav(?:e|es|ed|ing)|heat(?:s|ed|ing)?)\b/;

function heatsPoultry(text: string): boolean {
  const words = normalize(text).match(/[\p{L}\p{N}]+/gu) ?? [];
  return words.some((word, index) =>
    POULTRY.test(word) &&
    words.slice(Math.max(0, index - 4), index + 5).some((nearby) => HEAT.test(nearby))
  );
}

/** True if the recipe serves poultry raw: a raw dish, or raw poultry with no cooking step. */
export function findRawPoultry(title: string, ingredients: string[], instructions: string[]): boolean {
  const poultry = ingredients
    .map((item) => normalize(item).replace(POULTRY_FLAVOURING, ""))
    .filter((item) => POULTRY.test(item));
  const name = normalize(title);
  if (!poultry.length && !POULTRY.test(name)) return false;

  const steps = normalize(instructions.join("\n"));
  if (RAW_DISH.test(name) || RAW_DISH.test(steps) || /\braw\b/.test(name) || RAW_SERVING.test(steps)) {
    return true;
  }
  return poultry.some((item) => !READY_TO_EAT.test(item)) && !heatsPoultry(name) &&
    !instructions.some(heatsPoultry);
}

/** True if a poultry recipe states an internal temperature below 165°F / 74°C. */
export function findUndercookedPoultry(ingredients: string[], instructions: string[]): boolean {
  const list = normalize(ingredients.join("\n")).replace(POULTRY_FLAVOURING, "");
  if (!POULTRY.test(list)) return false;

  return instructions.some((step) =>
    // Split on sentence ends, but not on the point in 73.9.
    step.toLowerCase().split(/[.;!?](?=\s|$)/).some((sentence) => {
      // Oven, oil and water temperatures are not internal temperatures.
      const internal = /\binternal|\bthermometer\b/.test(sentence) ||
        (POULTRY.test(sentence) && /\b(?:reach(?:es)?|registers?|reads?)\b/.test(sentence));
      if (OTHER_PROTEIN.test(sentence) && !POULTRY.test(sentence)) return false;
      if (!internal) return false;
      return [...sentence.matchAll(TEMPERATURE)].some(([, value, unit]) =>
        Number(value) < (unit.startsWith("c") ? 73.5 : 165)
      );
    })
  );
}
