import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useCallback, useEffect, useState } from 'react';
import {
    FlatList,
    RefreshControl,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { ActivityIndicator, Searchbar, Snackbar } from 'react-native-paper';
import { supabase } from '../lib/supabase';
import type { Recipe } from '../types/recipe';

type FeedStackParamList = {
  FeedList: undefined;
  RecipeDetail: { recipe: Recipe };
};

type Props = NativeStackScreenProps<FeedStackParamList, 'FeedList'>;

const PAGE = 20;

const FeedTab: React.FC<Props> = ({ navigation }) => {
  const [items, setItems] = useState<Recipe[]>([]);
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState('');
  const [initialLoading, setInitialLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [snack, setSnack] = useState<{ visible: boolean; msg: string }>({ visible: false, msg: '' });

  const showSnack = (msg: string) => setSnack({ visible: true, msg });

  const fetchPage = async (pageNum: number, append: boolean) => {
    const from = pageNum * PAGE;
    const to = from + PAGE - 1;

    let q = supabase
      .from('recipes')
      .select('*')
      .eq('is_public', true)
      .order('created_at', { ascending: false })
      .range(from, to);

    if (search.trim()) {
      q = q.ilike('title', `%${search.trim()}%`);
    }

    const { data, error } = await q;
    if (error) {
      showSnack(`Load failed: ${error.message}`);
      return;
    }
    setItems((prev) => (append ? [...prev, ...(data || [])] : (data || [])));
  };

  const loadInitial = useCallback(async () => {
    setInitialLoading(true);
    setPage(0);
    await fetchPage(0, false);
    setInitialLoading(false);
  }, [search]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    setPage(0);
    await fetchPage(0, false);
    setRefreshing(false);
  }, [search]);

  const loadMore = useCallback(async () => {
    if (loadingMore || initialLoading) return;
    setLoadingMore(true);
    const next = page + 1;
    await fetchPage(next, true);
    setPage(next);
    setLoadingMore(false);
  }, [page, loadingMore, initialLoading, search]);

  useEffect(() => {
    // initial + when search changes (debounce could be added later)
    loadInitial();
  }, [loadInitial]);

  return (
    <View style={styles.container}>
      <Searchbar
        placeholder="Search titles..."
        value={search}
        onChangeText={setSearch}
        style={{ margin: 12 }}
      />

      {initialLoading ? (
        <View style={styles.center}>
          <ActivityIndicator />
          <Text style={{ marginTop: 8, color: '#666' }}>Loading feed…</Text>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(it) => it.id || Math.random().toString()}
          contentContainerStyle={{ padding: 12, paddingBottom: 24 }}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.card}
              activeOpacity={0.7}
              onPress={() => navigation.navigate('RecipeDetail', { recipe: item })}
            >
              <Text style={styles.title}>{item.title}</Text>
              <Text style={styles.meta}>
                {item.meal_type || 'Meal'} • {item.est_time_minutes ?? '?'} min • {item.servings ?? '?'} servings
                {typeof item.calories === 'number' ? ` • ${item.calories} kcal` : ''}
              </Text>
            </TouchableOpacity>
          )}
          onEndReachedThreshold={0.4}
          onEndReached={loadMore}
          ListEmptyComponent={
            <View style={styles.center}>
              <Text>No public recipes yet.</Text>
            </View>
          }
          ListFooterComponent={
            loadingMore ? (
              <View style={{ paddingVertical: 10, alignItems: 'center' }}>
                <ActivityIndicator />
              </View>
            ) : undefined
          }
        />
      )}

      <Snackbar
        visible={snack.visible}
        onDismiss={() => setSnack({ visible: false, msg: '' })}
        duration={2000}
      >
        {snack.msg}
      </Snackbar>
    </View>
  );
};

export default FeedTab;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: {
    padding: 16,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#ddd',
    backgroundColor: '#fff',
    marginBottom: 10,
  },
  title: { fontSize: 18, fontWeight: 'bold', marginBottom: 4 },
  meta: { color: '#666' },
});
