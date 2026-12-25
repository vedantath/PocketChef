import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import React, { type ComponentProps } from 'react';
import { IconButton } from 'react-native-paper';

import { errorMessage } from '@/src/lib/errors';
import { useToast } from '@/src/lib/toast';
import { supabase } from '@/src/lib/supabase';

const icon = (name: ComponentProps<typeof Ionicons>['name']) =>
  function TabIcon({ color, size }: { color: unknown; size: number }) {
    return <Ionicons name={name} color={color as string} size={size} />;
  };

export default function TabLayout() {
  const toast = useToast();

  const logOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) toast(errorMessage(error));
  };

  return (
    <Tabs
      screenOptions={{
        headerRight: () => <IconButton icon="logout" accessibilityLabel="Log out" onPress={logOut} />,
      }}>
      <Tabs.Screen name="index" options={{ title: 'Cook', headerTitle: 'PocketChef', tabBarIcon: icon('restaurant') }} />
      <Tabs.Screen name="saved" options={{ title: 'Saved', headerTitle: 'Saved recipes', tabBarIcon: icon('bookmarks') }} />
      <Tabs.Screen name="feed" options={{ title: 'Feed', headerTitle: 'Public feed', tabBarIcon: icon('globe-outline') }} />
    </Tabs>
  );
}
