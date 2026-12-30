import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { Card, Text, useTheme } from 'react-native-paper';
import { photoUrl } from '../lib/recipes';
import type { Recipe } from '../types/recipe';
import { recipeSummary } from './recipeSummary';

export function RecipeCard({ recipe, onPress }: { recipe: Recipe; onPress: () => void }) {
  const { colors } = useTheme();
  const photo = photoUrl(recipe);

  return (
    <Card mode="outlined" accessibilityRole="button" onPress={onPress} style={[styles.card, { backgroundColor: colors.surface }]}>
      <Card.Content style={styles.content}>
        {photo ? <Image testID="thumbnail" source={{ uri: photo }} style={styles.thumbnail} /> : null}
        <View style={styles.text}>
          <Text variant="titleMedium">{recipe.title}</Text>
          <Text variant="bodyMedium" style={{ color: colors.onSurfaceVariant }}>
            {recipeSummary(recipe)}
          </Text>
          {recipe.author ? (
            <Text variant="bodySmall" numberOfLines={1} style={{ color: colors.onSurfaceVariant }}>
              Shared by {recipe.author.display_name}
            </Text>
          ) : null}
        </View>
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 12 },
  content: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  thumbnail: { width: 56, height: 56, borderRadius: 8 },
  text: { flex: 1 },
});
