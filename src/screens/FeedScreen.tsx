import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { ActivityIndicator, Button, Searchbar } from 'react-native-paper';

import { RecipeCard } from '../components/RecipeCard';
import { Screen } from '../components/Screen';
import { StateView } from '../components/StateView';
import { errorMessage } from '../lib/errors';
import { useUserId } from '../lib/auth';
import { hasBlocks, listPublicRecipes, unblockAll } from '../lib/recipes';
import { useToast } from '../lib/toast';
import type { Recipe } from '../types/recipe';

const PAGE = 20;

export default function FeedScreen() {
  const toast = useToast();
  const userId = useUserId();
  const [blocking, setBlocking] = useState(false);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<Recipe[] | null>(null);
  const [error, setError] = useState('');
  const [hasMore, setHasMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  // Only the newest request may update the list.
  const latest = useRef(0);
  const count = useRef(0);
  const busy = useRef(false);
  // The search that the rows on screen belong to.
  const shownQuery = useRef('');

  useEffect(() => {
    const timer = setTimeout(() => setQuery(search), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const load = useCallback(
    async (mode: 'reload' | 'more') => {
      if (mode === 'more' && (busy.current || shownQuery.current !== query)) return;
      if (shownQuery.current !== query) {
        // Never mix, or show as matches, rows from a previous search.
        shownQuery.current = query;
        count.current = 0;
        setItems(null);
        setHasMore(false);
        setError('');
      }
      const request = ++latest.current;
      busy.current = true;
      // A reload keeps as many rows as are on screen, so the scroll position holds.
      const from = mode === 'more' ? count.current : 0;
      const size = mode === 'more' ? PAGE : Math.max(PAGE, count.current);
      try {
        const rows = await listPublicRecipes(query, from, from + size - 1);
        if (request !== latest.current) return;
        setItems((current) => {
          // A recipe published between pages shifts the offsets, so drop repeats.
          const seen = new Set(mode === 'more' ? current?.map((r) => r.id) : []);
          const next = mode === 'more' ? [...(current ?? []), ...rows.filter((r) => !seen.has(r.id))] : rows;
          count.current = next.length;
          return next;
        });
        setHasMore(rows.length === size);
        setError('');
      } catch (e) {
        if (request !== latest.current) return;
        setError(errorMessage(e));
        if (count.current) toast(errorMessage(e));
      } finally {
        if (request === latest.current) busy.current = false;
      }
    },
    [query, toast]
  );

  useFocusEffect(
    useCallback(() => {
      load('reload');
    }, [load])
  );

  useFocusEffect(
    useCallback(() => {
      // Only decides whether to offer "Unblock all", so a failure can stay quiet.
      hasBlocks().then(setBlocking, () => {});
    }, [])
  );

  const unblock = async () => {
    try {
      await unblockAll(userId!);
      setBlocking(false);
      await load('reload');
    } catch (e) {
      toast(errorMessage(e));
    }
  };

  const refresh = async () => {
    setRefreshing(true);
    await load('reload');
    setRefreshing(false);
  };

  const loadMore = async () => {
    if (!hasMore || busy.current) return;
    setLoadingMore(true);
    await load('more');
    setLoadingMore(false);
  };

  return (
    <Screen scroll={false}>
      <Searchbar placeholder="Search titles" value={search} onChangeText={setSearch} style={styles.search} />
      {blocking ? (
        <Button icon="account-check-outline" onPress={unblock} style={styles.unblock}>
          Unblock all authors
        </Button>
      ) : null}
      {!items ? (
        error ? (
          <StateView message={error} actionLabel="Try again" onAction={() => load('reload')} />
        ) : (
          <StateView loading />
        )
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id!}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          ListEmptyComponent={
            error ? (
              <StateView message={error} actionLabel="Try again" onAction={() => load('reload')} />
            ) : (
              <StateView message={query.trim() ? 'No recipes match your search.' : 'No public recipes yet.'} />
            )
          }
          ListFooterComponent={loadingMore ? <ActivityIndicator style={styles.footer} /> : undefined}
          onEndReachedThreshold={0.4}
          onEndReached={loadMore}
          renderItem={({ item }) => (
            <RecipeCard
              recipe={item}
              onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: item.id! } })}
            />
          )}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  search: { margin: 16, marginBottom: 0 },
  unblock: { alignSelf: 'flex-end', marginHorizontal: 16 },
  list: { flexGrow: 1, padding: 16 },
  separator: { height: 8 },
  footer: { paddingVertical: 12 },
});
