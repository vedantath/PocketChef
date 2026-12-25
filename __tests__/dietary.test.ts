import { parseInput } from '../supabase/functions/generate-recipe/recipe';
import { findTagConflicts } from '../supabase/functions/_shared/safety';

it.each([
  ['vegetarian', '200g chicken'],
  ['vegetarian', '2 anchovies'],
  ['vegan', '1 tbsp honey'],
  ['vegan', '2 eggs'],
  ['gluten-free', '1 cup flour'],
  ['gluten-free', '2 tbsp soy sauce'],
  ['dairy-free', '1 tbsp butter'],
  ['dairy-free', '50g parmesan'],
  ['egg-free', 'mayonnaise'],
  ['nut-free', 'a handful of walnuts'],
  ['nut-free', '2 tbsp peanut butter'],
  ['peanut-free', 'satay sauce'],
  ['soy-free', 'firm tofu'],
  ['fish-free', 'Worcestershire sauce'],
  ['shellfish-free', 'oyster sauce'],
  ['sesame-free', 'tahini'],
])('%s does not allow %j', (tag, ingredient) => {
  expect(findTagConflicts([ingredient], [tag])).toBe(tag);
});

it.each([
  ['vegetarian', 'vegetarian sausages'],
  ['vegan', '1 can coconut milk'],
  ['vegan', 'vegan butter'],
  ['vegan', 'peanut butter and butternut squash'],
  ['dairy-free', 'almond milk'],
  ['dairy-free', 'cream of tartar'],
  ['egg-free', '1 eggplant'],
  ['gluten-free', 'gluten-free soy sauce'],
  ['gluten-free', 'soy sauce (gluten-free)'],
  ['gluten-free', '1 cup rice flour'],
  ['gluten-free', 'corn tortillas'],
  ['nut-free', 'nutmeg and coconut'],
  ['shellfish-free', 'oyster mushrooms'],
  ['dairy-free', 'sunflower seed butter'],
  ['egg-free', '1 flax egg'],
  ['vegan', 'flaxseed meal (mixed with water as egg substitute)'],
])('%s allows %j', (tag, ingredient) => {
  expect(findTagConflicts([ingredient], [tag])).toBeNull();
});

it('only applies the tags that were asked for', () => {
  expect(findTagConflicts(['chicken', 'butter'], [])).toBeNull();
  expect(findTagConflicts(['chicken'], ['nut-free'])).toBeNull();
});

describe('dietary tags in parseInput', () => {
  it('defaults to none and removes repeats', () => {
    expect(parseInput({ ingredients: 'egg' })).toMatchObject({ value: { dietaryTags: [] } });
    expect(parseInput({ ingredients: 'egg', dietaryTags: ['vegan', 'vegan'] })).toMatchObject({
      value: { dietaryTags: ['vegan'] },
    });
  });

  it.each([['keto'], 'vegan', [1]])('rejects %j', (dietaryTags) => {
    expect(parseInput({ ingredients: 'egg', dietaryTags }).ok).toBe(false);
  });
});
