import { Ionicons } from '@expo/vector-icons';
import { router, Tabs } from 'expo-router';
import React, { type ComponentProps } from 'react';
import { View } from 'react-native';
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
        headerRight: () => (
          <View style={{ flexDirection: 'row' }}>
            <IconButton icon="account-edit-outline" accessibilityLabel="Your name" onPress={() => router.push('/name')} />
            <IconButton icon="logout" accessibilityLabel="Log out" onPress={logOut} />
          </View>
        ),
      }}>
      <Tabs.Screen name="index" options={{ title: 'Cook', headerTitle: 'PocketChef', tabBarIcon: icon('restaurant') }} />
      <Tabs.Screen name="saved" options={{ title: 'Saved', headerTitle: 'Saved recipes', tabBarIcon: icon('bookmarks') }} />
      <Tabs.Screen name="feed" options={{ title: 'Feed', headerTitle: 'Public feed', tabBarIcon: icon('globe-outline') }} />
    </Tabs>
  );
}
