import { checkRecipe } from '../supabase/functions/publish-recipe/check';

const recipe = { title: 'Omelette', ingredients: ['2 eggs'], instructions: ['Cook until set.'] };

const client = (flagged = false) => {
  const create = jest.fn().mockResolvedValue({ results: [{ flagged, categories: { hate: flagged } }] });
  return { create, moderations: { create } };
};

it('allows a clean recipe after moderating all of its text', async () => {
  const fake = client();
  await expect(checkRecipe(fake, recipe)).resolves.toBeNull();
  expect(fake.create.mock.calls[0][0].input).toBe('Omelette\n2 eggs\nCook until set.');
});

it('refuses flagged text', async () => {
  await expect(checkRecipe(client(true), recipe)).resolves.toMatchObject({ reason: 'moderation: hate' });
});

it.each([
  ['an unsafe item', { ...recipe, ingredients: ['bleach'] }],
  ['raw poultry', { title: 'Chicken Sashimi', ingredients: ['chicken'], instructions: ['Slice.'] }],
  ['undercooked poultry', { ...recipe, ingredients: ['chicken'], instructions: ['Cook to an internal 140°F.'] }],
])('refuses %s without calling OpenAI', async (_name, bad) => {
  const fake = client();
  await expect(checkRecipe(fake, bad)).resolves.not.toBeNull();
  expect(fake.create).not.toHaveBeenCalled();
});

it('copes with malformed lists in old rows', async () => {
  await expect(checkRecipe(client(), { ...recipe, ingredients: { x: 1 }, instructions: [null] })).resolves.toBeNull();
});

it('does not allow sharing when moderation is down', async () => {
  const fake = client();
  fake.create.mockRejectedValue(new Error('down'));
  await expect(checkRecipe(fake, recipe)).rejects.toThrow('down');
});

it('holds a recipe to the dietary tags it claims', async () => {
  await expect(checkRecipe(client(), { ...recipe, dietary_tags: ['vegan'] })).resolves.toMatchObject({
    reason: 'tag conflict: vegan',
  });
});
