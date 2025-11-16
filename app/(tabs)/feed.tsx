import FeedTab from '@/src/screens/FeedTab';
import { RecipeDetailScreen } from '@/src/screens/RecipeDetailScreen';
import type { Recipe } from '@/src/types/recipe';
import { NavigationIndependentTree } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React from 'react';
import { Provider as PaperProvider } from 'react-native-paper';

type FeedStackParamList = {
  FeedList: undefined;
  RecipeDetail: { recipe: Recipe };
};

const Stack = createNativeStackNavigator<FeedStackParamList>();

export default function FeedTabScreen() {
  return (
    <PaperProvider>
      <NavigationIndependentTree>
        <Stack.Navigator>
          <Stack.Screen name="FeedList" component={FeedTab} options={{ title: 'Public Feed' }} />
          <Stack.Screen name="RecipeDetail" component={RecipeDetailScreen} options={{ title: 'Recipe' }} />
        </Stack.Navigator>
      </NavigationIndependentTree>
    </PaperProvider>
  );
}
