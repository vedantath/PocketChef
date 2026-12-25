import { MAX_INGREDIENTS_LENGTH, parseInput, parseRecipe } from '../supabase/functions/generate-recipe/recipe';

const input = { ingredients: 'egg', mealType: 'dinner', complexity: 'easy', servings: 2, dietaryTags: [] as never[] } as const;

describe('parseInput', () => {
  it('fills in defaults', () => {
    expect(parseInput({ ingredients: ' egg ' })).toEqual({ ok: true, value: input });
  });

  it.each([
    null,
    { ingredients: '   ' },
    { ingredients: 'x'.repeat(MAX_INGREDIENTS_LENGTH + 1) },
    { ingredients: 'egg', servings: 0 },
    { ingredients: 'egg', servings: 13 },
    { ingredients: 'egg', servings: 1.5 },
    { ingredients: 'egg', servings: '2' },
    { ingredients: 'egg', mealType: 'brunch' },
    { ingredients: 'egg', complexity: 'extreme' },
  ])('rejects %j', (body) => {
    expect(parseInput(body).ok).toBe(false);
  });
});

describe('parseRecipe', () => {
  it.each(['not json', '[]', '{"title":"t","ingredients":[],"instructions":["cook"]}'])('rejects %s', (content) => {
    expect(parseRecipe(content, input)).toBeNull();
  });

  it('rounds numbers, drops nonsense and keeps the requested settings', () => {
    const content = JSON.stringify({
      title: 'Omelette',
      ingredients: ['egg', 3],
      instructions: ['cook'],
      calories: 310.6,
      macros: { protein: -1 },
      servings: 9,
    });
    expect(parseRecipe(content, input)).toMatchObject({
      ingredients: ['egg'],
      calories: 311,
      macros: { protein: null, carbs: null, fat: null },
      est_time_minutes: null,
      servings: 2,
      meal_type: 'dinner',
    });
  });
});
