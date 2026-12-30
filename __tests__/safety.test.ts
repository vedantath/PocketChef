import { findRawPoultry, findUndercookedPoultry, findUnsafe } from '../supabase/functions/_shared/safety';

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

  it('checks poultry temperatures in mixed-protein recipes', () => {
    expect(findUndercookedPoultry(['chicken', 'salmon'], ['Cook chicken to an internal temperature of 145°F.']))
      .toBe(true);
    expect(findUndercookedPoultry(['chicken', 'salmon'], ['Cook salmon to an internal temperature of 125°F.']))
      .toBe(false);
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

describe('findRawPoultry', () => {
  it.each<[string, string[], string[]]>([
    ['Chicken Sashimi', ['raw chicken breast'], ['Slice thinly and serve with soy sauce.']],
    ['Chicken Tartare', ['chicken'], ['Chop finely.', 'Heat the plates.']],
    ['Chicken Salad', ['chicken breast'], ['Slice and toss with lettuce.']],
    ['Lime Chicken', ['chicken'], ['Marinate as for ceviche.']],
    ['Chicken Salad', ['chicken breast'], ['Heat oil for the dressing, then slice the chicken and serve.']],
    ['Chicken Salad', ['chicken breast'], ['Heat oil, then slice the chicken and serve.']],
    ['Chicken Salad', ['chicken breast'], ['Heat the chicken, then serve it raw.']],
  ])('rejects %s', (title, ingredients, instructions) => {
    expect(findRawPoultry(title, ingredients, instructions)).toBe(true);
  });

  it.each<[string, string[], string[]]>([
    ['Roast Chicken', ['1 chicken'], ['Wash your hands after touching raw chicken.', 'Roast for an hour.']],
    ['Chicken Stir-Fry', ['chicken thighs'], ['Stir-fry until no pink remains.']],
    ['Chicken Salad', ['2 cups cooked chicken'], ['Toss with mayonnaise.']],
    ['Turkey Sandwich', ['deli turkey'], ['Layer on bread.']],
    ['Tuna Tartare', ['tuna'], ['Chop finely.']],
    ['Cucumber Soup', ['1 cup chicken stock', 'cucumber'], ['Blend and chill.']],
  ])('allows %s', (title, ingredients, instructions) => {
    expect(findRawPoultry(title, ingredients, instructions)).toBe(false);
  });
});
