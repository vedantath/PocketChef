import { render, screen, userEvent } from '@testing-library/react-native';
import React from 'react';
import { PaperProvider } from 'react-native-paper';

import { getRecipe, saveCopy } from '../src/lib/recipes';
import RecipeScreen from '../src/screens/RecipeScreen';

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), replace: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: () => ({ id: 'r1' }),
  useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect]),
  DarkTheme: {},
  DefaultTheme: {},
}));
jest.mock('../src/lib/auth', () => ({ useUserId: () => 'me' }));
jest.mock('../src/lib/recipes', () => ({
  getRecipe: jest.fn(),
  saveCopy: jest.fn(async () => 'saved'),
  setRecipePublic: jest.fn(),
  deleteRecipe: jest.fn(),
  reportRecipe: jest.fn(),
  photoUrl: () => null,
  blockAuthor: jest.fn(),
}));

const recipe = (user_id: string) => ({
  id: 'r1',
  user_id,
  title: 'Fried Rice',
  ingredients: ['rice'],
  instructions: ['fry'],
  is_public: true,
});

const open = () =>
  render(
    <PaperProvider>
      <RecipeScreen />
    </PaperProvider>
  );

it('lets the owner share and delete, but not copy', async () => {
  jest.mocked(getRecipe).mockResolvedValue(recipe('me'));
  await open();

  expect(await screen.findByText('Fried Rice')).toBeOnTheScreen();
  expect(screen.getByLabelText('Public')).toBeOnTheScreen();
  expect(screen.getByText(/AI-generated/)).toBeOnTheScreen();
  expect(screen.getByText('Delete')).toBeOnTheScreen();
  expect(screen.getByText('Edit')).toBeOnTheScreen();
  expect(screen.queryByText('Save to my recipes')).not.toBeOnTheScreen();
  expect(screen.queryByText('Report')).not.toBeOnTheScreen();
});

it('lets other users save a copy, but not share or delete', async () => {
  jest.mocked(getRecipe).mockResolvedValue(recipe('someone-else'));
  await open();

  await userEvent.setup().press(await screen.findByText('Save to my recipes'));

  expect(saveCopy).toHaveBeenCalledWith('me', expect.objectContaining({ id: 'r1' }));
  expect(screen.getByText('Saved')).toBeOnTheScreen();
  expect(screen.queryByLabelText('Public')).not.toBeOnTheScreen();
  expect(screen.queryByText('Delete')).not.toBeOnTheScreen();
  expect(screen.queryByText('Edit')).not.toBeOnTheScreen();
});

it('shows the dietary tags with a warning', async () => {
  jest.mocked(getRecipe).mockResolvedValue({ ...recipe('me'), dietary_tags: ['nut-free'] });
  await open();

  expect(await screen.findByText(/nut-free.*Not an allergy-safe guarantee/)).toBeOnTheScreen();
});

it('survives a public recipe with malformed lists', async () => {
  jest.mocked(getRecipe).mockResolvedValue({
    ...recipe('someone-else'),
    ingredients: { x: 1 } as never,
    instructions: [{}, 'fry'] as never,
  });
  await open();

  expect(await screen.findByText('1. fry')).toBeOnTheScreen();
});

it('says so when the recipe is not visible', async () => {
  jest.mocked(getRecipe).mockResolvedValue(null);
  await open();

  expect(await screen.findByText("This recipe isn't available.")).toBeOnTheScreen();
});

it('tells the owner when a recipe is hidden', async () => {
  jest.mocked(getRecipe).mockResolvedValue({ ...recipe('me'), hidden_at: '2026-01-01T00:00:00Z' });
  await open();

  expect(await screen.findByText(/Hidden by moderation/)).toBeOnTheScreen();
});
