import { findUndercookedPoultry, findUnsafe } from '../supabase/functions/_shared/safety';

describe('findUnsafe', () => {
  it.each([
    ['chicken, bleach', 'bleach'],
    ['BLEACH', 'bleach'],
    ['b.l.e.a.c.h and rice', 'bleach'],
    ['b l e a c h', 'bleach'],
    ['ble\u200bach', 'bleach'],
    ['ｂｌｅａｃｈ', 'bleach'],
    ['bléach', 'bleach'],
    ['rat-poison', 'rat poison'],
    ['2 death caps', 'death cap'],
    ['crushed sleeping pills', 'sleeping pill'],
    ['rhubarb leaves', 'rhubarb leaves'],
  ])('finds the unsafe item in %j', (text, item) => {
    expect(findUnsafe([text])).toBe(item);
  });

  it.each([
    'bleached flour, unbleached sugar',
    'wild mushrooms',
    'methi leaves, dill weed, hemp seeds',
    'rhubarb, yewande sauce, soapberry',
    'a b c soup, 2 c. rice',
    'glutinous rice, petite peas, apricots',
  ])('allows %j', (text) => {
    expect(findUnsafe([text])).toBeNull();
  });
});

describe('findUndercookedPoultry', () => {
  const chicken = ['500g chicken breast'];

  it.each([
    'Cook until the internal temperature is 145°F.',
    'Roast until a thermometer reads 60°C.',
    'Fry until the chicken reaches 150 degrees F.',
  ])('rejects %j', (step) => {
    expect(findUndercookedPoultry(chicken, [step])).toBe(true);
  });

  it.each([
    'Cook until the internal temperature is 165°F (74°C).',
    'Cook until a thermometer reads 73.9 C.',
    'Preheat the oven to 150°C.',
    'Heat the oil until it reaches 140°C. Cook the chicken through.',
    'Add 2 c. water and simmer.',
  ])('allows %j', (step) => {
    expect(findUndercookedPoultry(chicken, [step])).toBe(false);
  });

  it('only judges dishes where poultry is the only meat', () => {
    const step = ['Cook the steak to an internal temperature of 135°F.'];
    expect(findUndercookedPoultry(['steak', '1 cup chicken stock'], step)).toBe(false);
    expect(findUndercookedPoultry(['chicken', 'salmon'], step)).toBe(false);
  });
});
