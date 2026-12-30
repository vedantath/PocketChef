import { act, render, screen, userEvent } from '@testing-library/react-native';
import React from 'react';
import { PaperProvider } from 'react-native-paper';

import { hasBlocks, listPublicRecipes, unblockAll } from '../src/lib/recipes';
import FeedScreen from '../src/screens/FeedScreen';

jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react');
  return {
    router: { push: jest.fn() },
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
    DarkTheme: {},
    DefaultTheme: {},
  };
});
jest.mock('../src/lib/auth', () => ({ useUserId: () => 'me' }));
jest.mock('../src/lib/recipes', () => ({
  listPublicRecipes: jest.fn(),
  photoUrl: () => null,
  hasBlocks: jest.fn(async () => false),
  unblockAll: jest.fn(async () => {}),
}));

const rows = [{ id: '1', title: 'Fried Rice', ingredients: [], instructions: [] }];

it('shows the error, not the previous rows, when a new search fails', async () => {
  jest.mocked(listPublicRecipes).mockResolvedValueOnce(rows);
  await render(
    <PaperProvider>
      <FeedScreen />
    </PaperProvider>
  );
  expect(await screen.findByText('Fried Rice')).toBeOnTheScreen();

  jest.mocked(listPublicRecipes).mockRejectedValueOnce(new Error('Boom'));
  await userEvent.setup().type(screen.getByPlaceholderText('Search titles'), 'egg');
  await act(() => new Promise((resolve) => setTimeout(resolve, 400)));

  expect(await screen.findByText('Boom')).toBeOnTheScreen();
  expect(screen.queryByText('Fried Rice')).not.toBeOnTheScreen();
  expect(screen.queryByText('No recipes match your search.')).not.toBeOnTheScreen();
});

it('offers to unblock only when someone is blocked', async () => {
  jest.mocked(listPublicRecipes).mockResolvedValue(rows);
  jest.mocked(hasBlocks).mockResolvedValueOnce(true);
  await render(
    <PaperProvider>
      <FeedScreen />
    </PaperProvider>
  );
  await userEvent.setup().press(await screen.findByText('Unblock all authors'));
  expect(unblockAll).toHaveBeenCalledWith('me');
  expect(screen.queryByText('Unblock all authors')).not.toBeOnTheScreen();
});

it('shows who shared a recipe, when the author has a name', async () => {
  jest.mocked(listPublicRecipes).mockResolvedValue([
    { ...rows[0], author: { display_name: 'Sam' } },
    { ...rows[0], id: '2', title: 'Soup', author: null },
  ]);
  await render(
    <PaperProvider>
      <FeedScreen />
    </PaperProvider>
  );
  expect(await screen.findByText('Shared by Sam')).toBeOnTheScreen();
  expect(screen.getAllByText(/Shared by/)).toHaveLength(1);
});
