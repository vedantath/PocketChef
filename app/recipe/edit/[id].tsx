import { useLocalSearchParams } from 'expo-router';
import React from 'react';

import EditRecipeScreen from '@/src/screens/EditRecipeScreen';

export default function EditRecipeRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <EditRecipeScreen key={id} />;
}
