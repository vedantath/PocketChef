import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Card } from 'react-native-paper';

type Macros = { protein?: number | null; carbs?: number | null; fat?: number | null } | null | undefined;

function NutritionCard({ calories, macros }: { calories?: number | null; macros?: Macros }) {
  const protein = macros && typeof macros === 'object' ? macros.protein : null;
  const carbs   = macros && typeof macros === 'object' ? macros.carbs   : null;
  const fat     = macros && typeof macros === 'object' ? macros.fat     : null;

  const hasAny =
    typeof calories === 'number' ||
    typeof protein === 'number' ||
    typeof carbs === 'number' ||
    typeof fat === 'number';

  return (
    <Card style={styles.card} mode="outlined">
      <Card.Title title="Nutrition" titleStyle={{ color: 'black' }} />
      <Card.Content>
        {!hasAny ? (
          <Text style={styles.muted}>No nutrition data yet.</Text>
        ) : (
          <View style={{ gap: 6 }}>
            <Row label="Calories" value={typeof calories === 'number' ? `${calories} cal` : '—'} />
            <Row label="Protein"  value={typeof protein  === 'number' ? `${protein} g`  : '—'} />
            <Row label="Carbs"    value={typeof carbs    === 'number' ? `${carbs} g`    : '—'} />
            <Row label="Fat"      value={typeof fat      === 'number' ? `${fat} g`      : '—'} />
          </View>
        )}
      </Card.Content>
    </Card>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: 16, borderRadius: 12, backgroundColor: '#FFFBFE' },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  value: { fontWeight: '600' },
  muted: { color: '#888', fontStyle: 'italic' },
});

export default NutritionCard;
