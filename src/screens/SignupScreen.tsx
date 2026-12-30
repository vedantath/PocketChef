import { Link, router } from 'expo-router';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, HelperText, Text, TextInput, useTheme } from 'react-native-paper';

import { Screen } from '../components/Screen';
import { errorMessage } from '../lib/errors';
import { saveName } from '../lib/profile';
import { supabase } from '../lib/supabase';
import { useToast } from '../lib/toast';

export default function SignupScreen() {
  const { colors } = useTheme();
  const toast = useToast();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const signUp = async () => {
    if (!email.trim() || !password) return setError('Please enter your email and password.');
    setError('');
    setLoading(true);
    const result = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { display_name: displayName.trim() || null } },
    });
    if (result.error) {
      setError(errorMessage(result.error));
      setLoading(false);
    } else if (!result.data.session) {
      // Email confirmation is enabled on the project.
      toast('Account created. Check your email to confirm it, then log in.');
      router.replace('/login');
    } else if (displayName.trim()) {
      // Entered under the notice below, so publish it now. It is checked first.
      saveName(displayName).catch((e) => toast(errorMessage(e)));
    }
  };

  return (
    <Screen>
      <View style={styles.form}>
        <Text variant="headlineMedium" accessibilityRole="header">Create your account</Text>
        <TextInput mode="outlined" label="Display name (optional)" value={displayName} onChangeText={setDisplayName} />
        <HelperText type="info">Shown to other users on recipes you share.</HelperText>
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
          autoComplete="new-password"
          value={password}
          onChangeText={setPassword}
          onSubmitEditing={signUp}
        />
        {!!error && <HelperText type="error" accessibilityRole="alert">{error}</HelperText>}
        <Button mode="contained" onPress={signUp} loading={loading} disabled={loading}>
          Sign up
        </Button>
        <Text variant="bodyMedium">
          Already have an account? <Link href="/login" style={{ color: colors.primary }}>Log in</Link>
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { flexGrow: 1, justifyContent: 'center', gap: 12, width: '100%', maxWidth: 420, alignSelf: 'center' },
});
