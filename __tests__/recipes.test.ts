import { deleteRecipe, photoUrl, saveRecipe, setRecipePublic } from '../src/lib/recipes';
import { supabase } from '../src/lib/supabase';

jest.mock('../src/lib/supabase', () => ({
  supabase: { functions: { invoke: jest.fn() }, from: jest.fn(), storage: { from: jest.fn() } },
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

const me = '11111111-1111-1111-1111-111111111111';
const other = '22222222-2222-2222-2222-222222222222';
const file = 'aaaaaaaa-0000-0000-0000-000000000001.jpg';
const stored = { title: 't', ingredients: [], instructions: [], id: 'r1', user_id: me };

it('loads photos only from our own bucket', () => {
  const getPublicUrl = jest.fn(() => ({ data: { publicUrl: 'https://ours/photo' } }));
  jest.mocked(supabase.storage.from).mockReturnValue({ getPublicUrl } as never);
  expect(photoUrl({ ...stored, image_url: `${me}/${file}` })).toBe('https://ours/photo');
  expect(photoUrl({ ...stored, image_url: 'https://tracker.example/a.jpg' })).toBeNull();
  expect(photoUrl(stored)).toBeNull();
});

it.each([
  ['the owner\'s photo', `${me}/${file}`, 1],
  ['anyone else\'s file', `${other}/${file}`, 0],
])('deleting a recipe removes %s only if it is theirs', async (_name, image_url, calls) => {
  const single = jest.fn().mockResolvedValue({ error: null });
  jest.mocked(supabase.from).mockReturnValue({ delete: () => ({ eq: () => ({ select: () => ({ single }) }) }) } as never);
  const remove = jest.fn().mockResolvedValue({ error: null });
  jest.mocked(supabase.storage.from).mockReturnValue({ remove } as never);
  remove.mockClear();
  await deleteRecipe({ ...stored, image_url });
  expect(remove).toHaveBeenCalledTimes(calls);
});
