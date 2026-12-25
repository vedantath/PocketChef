import { act, render, screen, userEvent } from '@testing-library/react-native';
import React from 'react';
import { PaperProvider } from 'react-native-paper';

import { listPublicRecipes } from '../src/lib/recipes';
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
jest.mock('../src/lib/recipes', () => ({ listPublicRecipes: jest.fn() }));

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
