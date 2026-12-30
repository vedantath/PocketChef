import { render, screen, userEvent } from '@testing-library/react-native';
import React from 'react';
import { PaperProvider } from 'react-native-paper';

import { estimateNutrition, getRecipe, updateRecipe } from '../src/lib/recipes';
import EditRecipeScreen from '../src/screens/EditRecipeScreen';

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), replace: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: () => ({ id: 'r1' }),
  DarkTheme: {},
  DefaultTheme: {},
}));
jest.mock('../src/lib/auth', () => ({ useUserId: () => 'me' }));
jest.mock('../src/lib/photo', () => ({ pickPhoto: jest.fn() }));
jest.mock('../src/lib/recipes', () => ({
  getRecipe: jest.fn(),
  estimateNutrition: jest.fn(),
  updateRecipe: jest.fn(async () => ({ revision: 1 })),
  setRecipePhoto: jest.fn(),
  photoUrl: () => null,
}));

const recipe = {
  id: 'r1',
  user_id: 'me',
  title: 'Toast',
  ingredients: ['bread'],
  instructions: ['Toast it.'],
  dietary_tags: ['nut-free'],
  calories: 100,
  revision: 0,
};

const open = () =>
  render(
    <PaperProvider>
      <EditRecipeScreen />
    </PaperProvider>
  );

beforeEach(() => jest.clearAllMocks());

it('is not available to anyone but the owner', async () => {
  jest.mocked(getRecipe).mockResolvedValue({ ...recipe, user_id: 'someone-else' });
  await open();
  expect(await screen.findByText("This recipe isn't available.")).toBeOnTheScreen();
  expect(screen.queryByText('Save changes')).not.toBeOnTheScreen();
});

it('saves a title change straight away', async () => {
  jest.mocked(getRecipe).mockResolvedValue(recipe);
  const user = userEvent.setup();
  await open();
  await user.type(await screen.findByLabelText('Title'), ' for two');
  await user.press(screen.getByText('Save changes'));

  expect(estimateNutrition).not.toHaveBeenCalled();
  expect(updateRecipe).toHaveBeenCalledWith('r1', expect.objectContaining({ title: 'Toast for two', calories: 100 }));
});

it('makes the owner review new ingredients and confirm the tags', async () => {
  jest.mocked(getRecipe).mockResolvedValue(recipe);
  jest.mocked(estimateNutrition).mockResolvedValue({ calories: 250, macros: null });
  const user = userEvent.setup();
  await open();
  await user.type(await screen.findByLabelText('Ingredients'), '\nwalnuts');
  await user.press(screen.getByText('Save changes'));

  expect(await screen.findByText(/go against nut-free/)).toBeOnTheScreen();
  expect(screen.getByText('Newly added allergens: nut.')).toBeOnTheScreen();
  expect(screen.getByDisplayValue('250')).toBeOnTheScreen();
  await user.press(screen.getByText('Save changes'));
  expect(updateRecipe).not.toHaveBeenCalled();

  await user.press(screen.getByRole('checkbox', { name: /these tags are correct/ }));
  await user.press(screen.getByText('Save changes'));
  expect(updateRecipe).toHaveBeenCalledWith(
    'r1',
    expect.objectContaining({ ingredients: ['bread', 'walnuts'], calories: 250, tagsConfirmed: true })
  );
});

it('leaves the nutrition blank, not old, when the estimate fails', async () => {
  jest.mocked(getRecipe).mockResolvedValue(recipe);
  jest.mocked(estimateNutrition).mockRejectedValue(new Error('No estimate.'));
  const user = userEvent.setup();
  await open();
  await user.type(await screen.findByLabelText('Ingredients'), '\njam');
  await user.press(screen.getByText('Save changes'));

  expect(await screen.findByText(/No estimate\. Enter the figures/)).toBeOnTheScreen();
  await user.press(screen.getByRole('checkbox', { name: /these tags are correct/ }));
  await user.press(screen.getByText('Save changes'));
  expect(updateRecipe).toHaveBeenCalledWith('r1', expect.objectContaining({ calories: null, macros: null }));
});
