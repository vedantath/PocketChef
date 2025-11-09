import { RecipeDetailScreen } from '@/src/screens/RecipeDetailScreen';
import { SavedRecipesTab } from '@/src/screens/SavedRecipesTab';
import type { Recipe } from '@/src/types/recipe';
import { NavigationIndependentTree } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React from 'react';

type SavedStackParamList = {
  SavedList: undefined;
  RecipeDetail: { recipe: Recipe };
};

const Stack = createNativeStackNavigator<SavedStackParamList>();

export default function SavedTabScreen() {
  return (
    <NavigationIndependentTree>
    <Stack.Navigator
      screenOptions={{
        contentStyle: { backgroundColor: '#ffffff' },
        headerStyle: { backgroundColor: '#ffffff' },
        headerTintColor: '#000000',
        headerTitleStyle: { color: '#000000' },
      }}
    >
      <Stack.Screen
        name="SavedList"
        component={SavedRecipesTab}
        options={{ title: 'Saved Recipes' }}
      />
      <Stack.Screen
        name="RecipeDetail"
        component={RecipeDetailScreen}
        options={{ title: 'Recipe' }}
      />
    </Stack.Navigator>
    </NavigationIndependentTree>
  );
}
