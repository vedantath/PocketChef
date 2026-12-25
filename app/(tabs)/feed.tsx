import FeedTab from '@/src/screens/FeedTab';
import { RecipeDetailScreen } from '@/src/screens/RecipeDetailScreen';
import type { Recipe } from '@/src/types/recipe';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React from 'react';
import { Provider as PaperProvider } from 'react-native-paper';

type FeedStackParamList = {
  FeedList: undefined;
  RecipeDetail: { recipe: Recipe };
};

const Stack = createNativeStackNavigator<FeedStackParamList>();

export default function FeedTabScreen() {
  const colorScheme = useColorScheme();

  return (
    <PaperProvider>
      <NavigationContainer theme={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
        <Stack.Navigator>
          <Stack.Screen name="FeedList" component={FeedTab} options={{ title: 'Public Feed' }} />
          <Stack.Screen name="RecipeDetail" component={RecipeDetailScreen} options={{ title: 'Recipe' }} />
        </Stack.Navigator>
      </NavigationContainer>
    </PaperProvider>
  );
}
