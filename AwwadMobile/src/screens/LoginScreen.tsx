import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { api, firstErrorMessage } from '../lib/api';
import { useT } from '../lib/i18n';
import { useStore } from '../lib/store';
import { colors, radius, spacing } from '../theme';
import type { LoginResponse } from '../types';
import { Button, Card, Screen, TextField } from '../components/ui';
import type { RootStackParamList } from '../navigation/types';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export default function LoginScreen() {
  const navigation = useNavigation<Nav>();
  const t = useT();
  const login = useStore(state => state.login);
  const baseUrl = useStore(state => state.baseUrl);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const onSubmit = async () => {
    setError(null);
    if (!username.trim() || !password) {
      setError(t('validationFailed'));
      return;
    }
    setLoading(true);
    try {
      const result = await api.post<LoginResponse>('/auth/login', {
        username: username.trim(),
        password,
        device_name: 'AwwadMobile',
      });
      await login(result.access_token, result.user);
    } catch (err) {
      setError(firstErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Screen padded={false}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <Text style={styles.title}>{t('appName')}</Text>
            <Text style={styles.subtitle}>{t('signIn')}</Text>
          </View>

          <Card>
            <TextField
              label={t('username')}
              value={username}
              onChangeText={setUsername}
              autoCapitalize="none"
              placeholder="admin"
            />
            <TextField
              label={t('password')}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              placeholder="••••••"
            />
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <Button title={t('signIn')} onPress={onSubmit} loading={loading} style={styles.button} />
          </Card>

          <Text style={styles.baseUrlLabel}>{t('baseUrl')}</Text>
          <Text style={styles.baseUrl}>{baseUrl}</Text>
          <Button
            title={t('serverSettings')}
            variant="outline"
            onPress={() => navigation.navigate('Settings')}
          />
        </ScrollView>
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: {
    padding: spacing.lg,
    paddingTop: spacing.xl * 2,
  },
  header: {
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
    color: colors.primary,
  },
  subtitle: {
    fontSize: 15,
    color: colors.muted,
    marginTop: spacing.xs,
  },
  error: {
    color: colors.danger,
    backgroundColor: '#fdecea',
    borderRadius: radius.sm,
    padding: spacing.md,
    marginBottom: spacing.md,
    fontSize: 14,
  },
  button: {
    marginTop: spacing.sm,
  },
  baseUrlLabel: {
    marginTop: spacing.xl,
    fontSize: 12,
    textTransform: 'uppercase',
    color: colors.muted,
    fontWeight: '700',
  },
  baseUrl: {
    color: colors.text,
    marginBottom: spacing.md,
    marginTop: spacing.xs,
  },
});
