import { type AIClient, checkInput, generateRecipe } from '../supabase/functions/generate-recipe/generate';
import { parseRecipe } from '../supabase/functions/generate-recipe/recipe';

const input = { ingredients: 'egg', mealType: 'dinner', complexity: 'easy', servings: 2, dietaryTags: [] as never[] } as const;
const omelette = { title: 'Omelette', ingredients: ['2 eggs'], instructions: ['Cook until set.'] };

type Reply = { recipe?: object; finish?: string; refusal?: string; flagged?: boolean[] };

function fakeClient({ recipe = omelette, finish = 'stop', refusal, flagged = [false, false] }: Reply = {}) {
  const moderate = jest.fn();
  for (const hit of flagged) {
    moderate.mockResolvedValueOnce({ results: [{ flagged: hit, categories: { violence: hit } }] });
  }
  const complete = jest.fn().mockResolvedValue({
    choices: [{ finish_reason: finish, message: { content: JSON.stringify(recipe), refusal } }],
  });
  const client: AIClient = { moderations: { create: moderate }, chat: { completions: { create: complete } } };
  return { client, moderate, complete };
}

it('returns a clean recipe after checking the input and the output', async () => {
  const { client, moderate } = fakeClient();
  await expect(generateRecipe(client, input)).resolves.toMatchObject({ ok: true, recipe: { title: 'Omelette' } });
  expect(moderate).toHaveBeenCalledTimes(2);
  expect(moderate.mock.calls[1][0].input).toContain('Cook until set.');
});

it('does not call the model when the input is flagged', async () => {
  const { client, complete } = fakeClient({ flagged: [true] });
  await expect(generateRecipe(client, input)).resolves.toMatchObject({
    ok: false,
    status: 400,
    reason: 'input moderation: violence',
  });
  expect(complete).not.toHaveBeenCalled();
});

it.each<[string, Reply]>([
  ['flagged output', { flagged: [false, true] }],
  ['a refusal', { refusal: 'No.' }],
  ['a truncated reply', { finish: 'length' }],
  ['an unsafe ingredient', { recipe: { ...omelette, ingredients: ['1 tbsp bleach'] } }],
  [
    'undercooked poultry',
    { recipe: { ...omelette, ingredients: ['chicken'], instructions: ['Cook to an internal 140°F.'] } },
  ],
  ['raw poultry', { recipe: { ...omelette, ingredients: ['chicken'], instructions: ['Slice and serve.'] } }],
  [
    'a copy of the system prompt',
    { recipe: { ...omelette, title: 'You are a culinary assistant. Generate practical, clearly written recipes.' } },
  ],
])('rejects %s', async (_name, reply) => {
  await expect(generateRecipe(fakeClient(reply).client, input)).resolves.toMatchObject({ ok: false, status: 502 });
});

it('allows soap in an instruction', async () => {
  const recipe = { ...omelette, instructions: ['Wash your hands with soap.'] };
  await expect(generateRecipe(fakeClient({ recipe }).client, input)).resolves.toMatchObject({ ok: true });
});

it('fails closed when moderation is down', async () => {
  const { client, moderate, complete } = fakeClient();
  moderate.mockReset().mockRejectedValue(new Error('down'));
  await expect(generateRecipe(client, input)).rejects.toThrow('down');
  expect(complete).not.toHaveBeenCalled();
});

it('refuses unsafe input by name', () => {
  expect(checkInput(input)).toBeNull();
  expect(checkInput({ ...input, ingredients: 'egg, bleach' })).toContain('"bleach"');
});

it.each([
  ['title', { ...omelette, title: 'x'.repeat(201) }],
  ['ingredient list', { ...omelette, ingredients: ['é'.repeat(10_000)] }],
  ['instruction list', { ...omelette, instructions: ['x'.repeat(40_000)] }],
])('drops a recipe with an oversized %s', (_name, recipe) => {
  expect(parseRecipe(JSON.stringify(recipe), input)).toBeNull();
});

it('drops numbers the database would refuse', () => {
  expect(parseRecipe(JSON.stringify({ ...omelette, calories: 1e9 }), input)?.calories).toBeNull();
});

it('rejects a recipe that goes against a dietary tag', async () => {
  const { client } = fakeClient();
  await expect(generateRecipe(client, { ...input, dietaryTags: ['egg-free'] })).resolves.toMatchObject({
    ok: false,
    reason: 'tag conflict: egg-free',
  });
});
