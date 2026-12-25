import { RecipeDetailScreen } from '@/src/screens/RecipeDetailScreen';
import { SavedRecipesTab } from '@/src/screens/SavedRecipesTab';
import type { Recipe } from '@/src/types/recipe';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React from 'react';
import { Provider as PaperProvider } from 'react-native-paper';

type SavedStackParamList = {
  SavedList: undefined;
  RecipeDetail: { recipe: Recipe };
};

const Stack = createNativeStackNavigator<SavedStackParamList>();

export default function SavedTabScreen() {
  const colorScheme = useColorScheme();

  return (
    <PaperProvider>
      <NavigationContainer theme={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
        <Stack.Navigator>
          <Stack.Screen name="SavedList" component={SavedRecipesTab} options={{ title: 'Saved Recipes' }}/>
          <Stack.Screen name="RecipeDetail" component={RecipeDetailScreen} options={{ title: 'Recipe' }}/>
        </Stack.Navigator>
      </NavigationContainer>
    </PaperProvider>
  );
}
