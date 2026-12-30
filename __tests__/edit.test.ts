import { decodeJpeg, MAX_PHOTO_BYTES } from '../supabase/functions/_shared/photo';
import { findNewAllergens } from '../supabase/functions/_shared/safety';
import { type CurrentRecipe, estimateNutrition, saveEdit, setPhoto } from '../supabase/functions/edit-recipe/edit';
import { parseEdit, type RecipeEdit } from '../supabase/functions/edit-recipe/input';

const me = '11111111-1111-1111-1111-111111111111';
const oldPhoto = `${me}/aaaaaaaa-0000-0000-0000-000000000001.jpg`;
const jpeg = btoa(String.fromCharCode(0xff, 0xd8, 0xff, 0xe0, 1, 2));

const current: CurrentRecipe = {
  title: 'Rice',
  ingredients: ['rice'],
  instructions: ['Boil.'],
  dietary_tags: ['nut-free'],
  servings: 2,
  is_public: false,
  image_url: null,
  revision: 3,
};

const edit: RecipeEdit = {
  title: 'Rice',
  ingredients: ['rice', 'peas'],
  instructions: ['Boil.'],
  dietary_tags: ['nut-free'],
  calories: 300,
  macros: null,
  revision: 3,
  tagsConfirmed: true,
};

const setup = ({ flagged = false, reply = '' } = {}) => {
  const moderate = jest.fn().mockResolvedValue({ results: [{ flagged, categories: { violence: flagged } }] });
  const complete = jest.fn().mockResolvedValue({ choices: [{ finish_reason: 'stop', message: { content: reply } }] });
  return {
    moderate,
    complete,
    ai: { moderations: { create: moderate }, chat: { completions: { create: complete } } },
    write: jest.fn<Promise<number | null>, [Record<string, unknown>]>(async () => 4),
    publishCredit: jest.fn(async () => true),
    upload: jest.fn(async () => `${me}/bbbbbbbb-0000-0000-0000-000000000002.jpg`),
    remove: jest.fn(async () => {}),
  };
};

describe('saving an edit', () => {
  it('saves a private recipe without the sharing checks', async () => {
    const deps = setup();
    await expect(saveEdit(current, edit, deps)).resolves.toEqual({ status: 200, body: { revision: 4 } });
    expect(deps.write).toHaveBeenCalledWith(expect.objectContaining({ calories: 300 }));
    expect(deps.publishCredit).not.toHaveBeenCalled();
    expect(deps.moderate).not.toHaveBeenCalled();
  });

  it('keeps the nutrition when the ingredients are unchanged', async () => {
    const deps = setup();
    await saveEdit(current, { ...edit, title: 'Plain rice', ingredients: ['rice'], tagsConfirmed: false }, deps);
    expect(deps.write.mock.calls[0][0]).not.toHaveProperty('calories');
  });

  it.each([
    ['ingredients', {}],
    ['tags', { ingredients: ['rice'], dietary_tags: [] }],
  ])('needs the tags confirmed when the %s change', async (_name, change) => {
    const deps = setup();
    const outcome = await saveEdit(current, { ...edit, ...change, tagsConfirmed: false }, deps);
    expect(outcome.status).toBe(400);
    expect(deps.write).not.toHaveBeenCalled();
  });

  it('refuses an edit made from an old copy', async () => {
    const deps = setup();
    await expect(saveEdit(current, { ...edit, revision: 2 }, deps)).resolves.toMatchObject({ status: 409 });
    expect(deps.write).not.toHaveBeenCalled();
  });

  it('checks a public recipe again and changes nothing if it fails', async () => {
    const deps = setup();
    const shared = { ...current, is_public: true };
    const outcome = await saveEdit(shared, { ...edit, ingredients: ['rice', 'walnuts'] }, deps);
    expect(outcome).toMatchObject({ status: 422, body: { error: expect.stringMatching(/weren't saved.*nut-free/) } });
    expect(deps.write).not.toHaveBeenCalled();
  });

  it('moderates the new text of a public recipe', async () => {
    const deps = setup({ flagged: true });
    const outcome = await saveEdit({ ...current, is_public: true }, edit, deps);
    expect(outcome.status).toBe(422);
    expect(deps.write).not.toHaveBeenCalled();
  });

  it('stops at the daily sharing limit', async () => {
    const deps = setup();
    deps.publishCredit.mockResolvedValue(false);
    await expect(saveEdit({ ...current, is_public: true }, edit, deps)).resolves.toMatchObject({ status: 429 });
    expect(deps.write).not.toHaveBeenCalled();
  });

  it('rejects values the database would refuse', () => {
    expect(parseEdit({ ...edit, title: 'x'.repeat(201) }).ok).toBe(false);
    expect(parseEdit({ ...edit, ingredients: [] }).ok).toBe(false);
    expect(parseEdit({ ...edit, dietary_tags: ['keto'] }).ok).toBe(false);
    expect(parseEdit({ ...edit, calories: -1 })).toMatchObject({ ok: true, value: { calories: null } });
  });
});

describe('photos', () => {
  it('accepts only small JPEGs', () => {
    expect(decodeJpeg(jpeg)).not.toBeNull();
    expect(decodeJpeg(btoa('<svg/>'))).toBeNull();
    const big = String.fromCharCode(0xff, 0xd8, 0xff) + 'x'.repeat(MAX_PHOTO_BYTES - 2);
    expect(decodeJpeg(btoa(big))).toBeNull();
  });

  it('replaces the old file', async () => {
    const deps = setup();
    const outcome = await setPhoto({ ...current, image_url: oldPhoto }, me, jpeg, deps);
    expect(outcome.status).toBe(200);
    expect(deps.remove).toHaveBeenCalledWith(oldPhoto);
    expect(deps.moderate).not.toHaveBeenCalled();
  });

  it('moderates a photo for a public recipe before storing it', async () => {
    const deps = setup({ flagged: true });
    const outcome = await setPhoto({ ...current, is_public: true }, me, jpeg, deps);
    expect(outcome.status).toBe(422);
    expect(deps.moderate.mock.calls[0][0].input).toEqual([
      { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${jpeg}` } },
    ]);
    expect(deps.upload).not.toHaveBeenCalled();
  });

  it('removes the new file if the recipe changed meanwhile, and keeps the old one', async () => {
    const deps = setup();
    deps.write.mockResolvedValue(null);
    const outcome = await setPhoto({ ...current, image_url: oldPhoto }, me, jpeg, deps);
    expect(outcome.status).toBe(409);
    expect(deps.remove).toHaveBeenCalledTimes(1);
    expect(deps.remove).not.toHaveBeenCalledWith(oldPhoto);
  });
});

describe('estimating nutrition', () => {
  const deps = (options?: Parameters<typeof setup>[0]) => ({
    ...setup(options),
    credit: jest.fn(async () => 'ok'),
    refund: jest.fn(async () => {}),
  });
  const reply = JSON.stringify({ calories: 310.4, macros: { protein: 6, carbs: 60, fat: 1 } });

  it('returns whole numbers per serving', async () => {
    await expect(estimateNutrition(current, ['rice'], deps({ reply }))).resolves.toEqual({
      status: 200,
      body: { calories: 310, macros: { protein: 6, carbs: 60, fat: 1 } },
    });
  });

  it('does not call OpenAI past the daily limit', async () => {
    const fake = deps();
    fake.credit.mockResolvedValue('user_limit');
    await expect(estimateNutrition(current, ['rice'], fake)).resolves.toMatchObject({ status: 429 });
    expect(fake.moderate).not.toHaveBeenCalled();
  });

  it('refunds the attempt when OpenAI fails', async () => {
    const fake = deps();
    fake.complete.mockRejectedValue(new Error('down'));
    await expect(estimateNutrition(current, ['rice'], fake)).rejects.toThrow('down');
    expect(fake.refund).toHaveBeenCalled();
  });

  it('reports an unusable reply', async () => {
    await expect(estimateNutrition(current, ['rice'], deps({ reply: 'nope' }))).resolves.toMatchObject({
      status: 502,
    });
  });
});

it('names allergens that an edit adds', () => {
  expect(findNewAllergens(['rice'], ['rice', 'peanut butter'])).toEqual(['nut', 'peanut']);
  expect(findNewAllergens(['walnuts'], ['walnuts', 'almonds'])).toEqual([]);
  expect(findNewAllergens(['rice'], ['rice', 'coconut milk'])).toEqual([]);
});
