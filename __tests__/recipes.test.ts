import { saveRecipe, setRecipePublic } from '../src/lib/recipes';
import { supabase } from '../src/lib/supabase';

jest.mock('../src/lib/supabase', () => ({
  supabase: { functions: { invoke: jest.fn() }, from: jest.fn() },
}));

const invoke = jest.mocked(supabase.functions.invoke);

it('shares a recipe through the checking function', async () => {
  invoke.mockResolvedValue({ data: {}, error: null });
  await setRecipePublic('r1', true);
  expect(invoke).toHaveBeenCalledWith('publish-recipe', { body: { id: 'r1' } });
  expect(supabase.from).not.toHaveBeenCalled();
});

it('passes on the reason a recipe was refused', async () => {
  const context = { status: 422, json: async () => ({ error: 'Not this one.' }) };
  invoke.mockResolvedValue({ data: null, error: { name: 'FunctionsHttpError', context } });
  await expect(setRecipePublic('r1', true)).rejects.toThrow('Not this one.');
});

it('saves the dietary tags with a recipe', async () => {
  const insert = jest.fn().mockResolvedValue({ error: null });
  jest.mocked(supabase.from).mockReturnValue({ insert } as never);
  await saveRecipe('me', { title: 't', ingredients: [], instructions: [], dietary_tags: ['vegan'] });
  expect(insert).toHaveBeenCalledWith(expect.objectContaining({ dietary_tags: ['vegan'] }));
});
