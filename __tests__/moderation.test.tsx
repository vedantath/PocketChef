import { render, screen, userEvent } from '@testing-library/react-native';
import React from 'react';
import { PaperProvider } from 'react-native-paper';

import { ModerationActions } from '../src/components/ModerationActions';
import { blockAuthor, reportRecipe } from '../src/lib/recipes';

jest.mock('../src/lib/recipes', () => ({
  reportRecipe: jest.fn(async () => 'reported'),
  blockAuthor: jest.fn(async () => {}),
}));

const onBlocked = jest.fn();
const open = () =>
  render(
    <PaperProvider>
      <ModerationActions userId="me" recipeId="r1" authorId="them" onBlocked={onBlocked} />
    </PaperProvider>
  );

it('reports a recipe with a reason', async () => {
  await open();
  const user = userEvent.setup();
  await user.press(screen.getByText('Report'));
  await user.press(await screen.findByText('Spam'));
  expect(reportRecipe).toHaveBeenCalledWith('me', 'r1', 'spam');
});

it('blocks only after confirmation', async () => {
  await open();
  const user = userEvent.setup();
  await user.press(screen.getByText('Block author'));
  expect(blockAuthor).not.toHaveBeenCalled();
  await user.press(await screen.findByText('Yes, block'));
  expect(blockAuthor).toHaveBeenCalledWith('me', 'them');
  expect(onBlocked).toHaveBeenCalled();
});
