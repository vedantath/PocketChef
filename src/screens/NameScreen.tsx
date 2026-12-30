import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, HelperText, Text, TextInput } from 'react-native-paper';

import { Screen } from '../components/Screen';
import { StateView } from '../components/StateView';
import { useUserId } from '../lib/auth';
import { errorMessage } from '../lib/errors';
import { getName, saveName } from '../lib/profile';
import { useToast } from '../lib/toast';

export default function NameScreen() {
  const userId = useUserId();
  const toast = useToast();
  const [name, setName] = useState<string | null>(null);
  const [shown, setShown] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    if (!userId) return;
    getName(userId).then(
      (current) => {
        setName(current.name);
        setShown(current.shown);
        setLoadError('');
      },
      (e) => setLoadError(errorMessage(e))
    );
  }, [userId]);

  useEffect(() => {
    load();
  }, [load]);

  const save = async () => {
    setError('');
    setSaving(true);
    try {
      const saved = await saveName(name ?? '');
      setName(saved ?? '');
      setShown(!!saved);
      toast(saved ? 'Name saved' : 'Name removed');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  if (name === null) {
    return (
      <Screen>
        {loadError ? <StateView message={loadError} actionLabel="Try again" onAction={load} /> : <StateView loading />}
      </Screen>
    );
  }

  return (
    <Screen>
      <View style={styles.form}>
        <Text variant="bodyMedium">
          {shown
            ? 'Other users see this name on recipes you share. Save it empty to remove it.'
            : 'Your recipes are shared without a name. Save one to show it to other users.'}
        </Text>
        <TextInput mode="outlined" label="Display name" maxLength={50} value={name} onChangeText={setName} />
        {!!error && <HelperText type="error" accessibilityRole="alert">{error}</HelperText>}
        <Button mode="contained" onPress={save} loading={saving} disabled={saving}>
          Save
        </Button>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { gap: 12 },
});
