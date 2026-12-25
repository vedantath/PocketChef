import { Link } from 'expo-router';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, HelperText, Text, TextInput, useTheme } from 'react-native-paper';

import { Screen } from '../components/Screen';
import { errorMessage } from '../lib/errors';
import { supabase } from '../lib/supabase';

export default function LoginScreen() {
  const { colors } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const logIn = async () => {
    if (!email.trim() || !password) return setError('Please enter your email and password.');
    setError('');
    setLoading(true);
    const result = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    // On success the auth guard switches to the app.
    if (result.error) {
      setError(errorMessage(result.error));
      setLoading(false);
    }
  };

  return (
    <Screen>
      <View style={styles.form}>
        <Text variant="headlineMedium" accessibilityRole="header">PocketChef</Text>
        <Text variant="bodyLarge">Log in to turn your ingredients into recipes.</Text>
        <TextInput
          mode="outlined"
          label="Email"
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
        />
        <TextInput
          mode="outlined"
          label="Password"
          secureTextEntry
          autoComplete="current-password"
          value={password}
          onChangeText={setPassword}
          onSubmitEditing={logIn}
        />
        {!!error && <HelperText type="error" accessibilityRole="alert">{error}</HelperText>}
        <Button mode="contained" onPress={logIn} loading={loading} disabled={loading}>
          Log in
        </Button>
        <Text variant="bodyMedium">
          New here? <Link href="/signup" style={{ color: colors.primary }}>Create an account</Link>
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { flexGrow: 1, justifyContent: 'center', gap: 12, width: '100%', maxWidth: 420, alignSelf: 'center' },
});
