import { render, screen, userEvent } from '@testing-library/react-native';
import React from 'react';
import { PaperProvider } from 'react-native-paper';

import { getName, saveName } from '../src/lib/profile';
import NameScreen from '../src/screens/NameScreen';
import { checkName, cleanName } from '../supabase/functions/set-display-name/check';

jest.mock('../src/lib/profile', () => ({
  getName: jest.fn(async () => ({ name: 'Sam', shown: false })),
  saveName: jest.fn(async (name: string) => name),
}));
jest.mock('../src/lib/auth', () => ({ useUserId: () => 'me' }));

const client = (flagged = false) => {
  const create = jest.fn().mockResolvedValue({ results: [{ flagged, categories: { hate: flagged } }] });
  return { create, moderations: { create } };
};

it.each([
  ['  Sam \n Lee\t', 'Sam Lee'],
  ['Sa\u200bm\u202e', 'Sam'],
  ['\t\u00a0\u200b\u3164', ''],
  ['...', ''],
  ['a'.repeat(60), 'a'.repeat(50)],
])('cleans %j', (input, expected) => {
  expect(cleanName(input)).toBe(expected);
});

it.each(['PocketChef Team', 'Pocket Chef', 'Admin', 'Official Kitchen'])('reserves %s', async (name) => {
  const fake = client();
  await expect(checkName(fake, name)).resolves.toMatchObject({ reason: 'reserved name' });
  expect(fake.create).not.toHaveBeenCalled();
});

it('moderates other names', async () => {
  await expect(checkName(client(), 'Padmini')).resolves.toBeNull();
  await expect(checkName(client(true), 'Rude')).resolves.toMatchObject({ reason: 'moderation: hate' });
});

it('shows a name only once its owner saves it', async () => {
  await render(
    <PaperProvider>
      <NameScreen />
    </PaperProvider>
  );
  expect(await screen.findByText(/shared without a name/)).toBeOnTheScreen();
  expect(getName).toHaveBeenCalledWith('me');
  await userEvent.setup().press(screen.getByText('Save'));
  expect(saveName).toHaveBeenCalledWith('Sam');
  expect(await screen.findByText(/Other users see this name/)).toBeOnTheScreen();
});
