import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React from 'react';
import { GeneratorScreen } from '../screens/GeneratorScreen';
import { RecipeDetailScreen } from '../screens/RecipeDetailScreen';
import { SavedRecipesScreen } from '../screens/SavedRecipesScreen';
import type { Recipe } from '../types/recipe';

export type AppStackParamList = {
    Generator: undefined;
    SavedRecipes: undefined;
    RecipeDetail: { recipe: Recipe };
};

const Stack = createNativeStackNavigator<AppStackParamList>();

export function AppStack() {
  return (
    <Stack.Navigator>
        <Stack.Screen
            name="Generator"
            component={GeneratorScreen}
            options={{ title: 'Smart Recipe' }}
        />
        <Stack.Screen
            name="SavedRecipes"
            component={SavedRecipesScreen}
            options={{ title: 'My Recipes' }}
        />
        <Stack.Screen
            name="RecipeDetail"
            component={RecipeDetailScreen}
            options={{ title: 'Recipe' }}
        />
    </Stack.Navigator>
  );
}
