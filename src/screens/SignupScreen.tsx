import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { Alert, Button, StyleSheet, Text, TextInput, View } from 'react-native';
import { supabase } from '../lib/supabase';
import type { AuthStackParamList } from '../navigation/AuthStack';

type Props = NativeStackScreenProps<AuthStackParamList, 'Signup'>;

export const SignupScreen: React.FC<Props> = ({ navigation }) => {
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [loading, setLoading] = useState(false);

  const handleSignup = async () => {
    if (!email || !password) {
      Alert.alert('Error', 'Please fill in email and password.');
      return;
    }

    try {
      setLoading(true);
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
            data: {
                display_name: displayName || null,
            },
        },
      });

      if (error) {
        Alert.alert('Signup failed', error.message);
        return;
      }

    //   const user = data.user;
    //   if (user) {
    //     // Insert into profiles table
    //     const { error: profileError } = await supabase.from('profiles').insert({
    //       id: user.id,
    //       display_name: displayName || null,
    //     });

    //     if (profileError) {
    //       console.error(profileError);
    //     }
    //   }

      Alert.alert(
        'Success',
        'Account created! Check your email to confirm (if email confirmations are enabled).'
      );
      navigation.navigate('Login');
    } catch (err: any) {
      Alert.alert('Signup error', err.message || 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Smart Recipe - Sign Up</Text>

  <Text style={[styles.label, styles.firstLabel]}>Display name</Text>
      <TextInput
        style={styles.input}
        placeholder="Display name (optional)"
        value={displayName}
        onChangeText={setDisplayName}
      />

      <Text style={styles.label}>Email</Text>
      <TextInput
        style={styles.input}
        placeholder="Email"
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
      />

      <Text style={styles.label}>Password</Text>
      <TextInput
        style={styles.input}
        placeholder="Password"
        secureTextEntry
        value={password}
        onChangeText={setPassword}
      />

      <Button
        title={loading ? 'Creating account...' : 'Sign Up'}
        onPress={handleSignup}
      />

      <View style={{ marginTop: 16 }}>
        <Text>
          Already have an account?{' '}
          <Text
            style={{ color: 'blue' }}
            onPress={() => navigation.navigate('Login')}
          >
            Log in
          </Text>
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 24,
    justifyContent: 'center',
  },
  title: {
    fontSize: 24,
    marginBottom: 24,
    fontWeight: 'bold',
  },
  label: {
    fontSize: 14,
    marginBottom: 4,
    marginTop: 12,
    fontWeight: '500',
  },
  firstLabel: {
    marginTop: 0,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ccc',
    padding: 12,
    marginBottom: 12,
    borderRadius: 8,
  },
});
