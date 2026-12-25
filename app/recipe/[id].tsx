import { useLocalSearchParams } from 'expo-router';
import React from 'react';

import RecipeScreen from '@/src/screens/RecipeScreen';

export default function RecipeRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <RecipeScreen key={id} />;
}
