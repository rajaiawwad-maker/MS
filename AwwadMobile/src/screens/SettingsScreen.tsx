import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { api } from '../lib/api';
import { APP_VERSION, APP_VERSION_CODE } from '../lib/appVersion';
import { useT } from '../lib/i18n';
import { useStore } from '../lib/store';
import { DEFAULT_BASE_URL, type StoredLang } from '../lib/storage';
import { colors, spacing } from '../theme';
import { Button, Card, KeyValue, Screen, SectionTitle, TextField } from '../components/ui';

export default function SettingsScreen() {
  const t = useT();
  const baseUrl = useStore(state => state.baseUrl);
  const setBaseUrl = useStore(state => state.setBaseUrl);
  const lang = useStore(state => state.lang);
  const setLang = useStore(state => state.setLang);
  const user = useStore(state => state.user);
  const logout = useStore(state => state.logout);

  const [draftUrl, setDraftUrl] = useState(baseUrl);
  const [message, setMessage] = useState<string | null>(null);

  const onSaveUrl = async () => {
    if (!draftUrl.trim()) {
      setMessage(t('validationFailed'));
      return;
    }
    await setBaseUrl(draftUrl);
    setMessage(t('saved'));
  };

  const onSelectLang = async (next: StoredLang) => {
    await setLang(next);
  };

  const onLogout = () => {
    Alert.alert(t('logout'), t('logout') + '?', [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('logout'),
        style: 'destructive',
        onPress: async () => {
          try {
            await api.post('/auth/logout');
          } catch {
            // ignore network errors on logout
          }
          await logout();
        },
      },
    ]);
  };

  return (
    <Screen padded={false}>
      <ScrollView contentContainerStyle={styles.content}>
        <SectionTitle>{t('serverSettings')}</SectionTitle>
        <Card>
          <TextField
            label={t('baseUrl')}
            value={draftUrl}
            onChangeText={setDraftUrl}
            autoCapitalize="none"
            placeholder={DEFAULT_BASE_URL}
          />
          {message ? <Text style={styles.message}>{message}</Text> : null}
          <Button title={t('saveBaseUrl')} onPress={onSaveUrl} />
        </Card>

        <SectionTitle>{t('language')}</SectionTitle>
        <Card>
          <View style={styles.langRow}>
            <Button
              title={t('english')}
              variant={lang === 'en' ? 'primary' : 'outline'}
              onPress={() => onSelectLang('en')}
              style={styles.langButton}
            />
            <Button
              title={t('arabic')}
              variant={lang === 'ar' ? 'primary' : 'outline'}
              onPress={() => onSelectLang('ar')}
              style={styles.langButton}
            />
          </View>
        </Card>

        {user ? (
          <>
            <SectionTitle>{t('profile')}</SectionTitle>
            <Card>
              <KeyValue label={t('username')} value={user.username} />
              <KeyValue label={t('role')} value={user.role_name} />
              <KeyValue label={t('email')} value={user.email ?? '-'} />
              <KeyValue label={t('phone')} value={user.phone ?? '-'} />
            </Card>
          </>
        ) : null}

        <SectionTitle>{t('about')}</SectionTitle>
        <Card>
          <KeyValue label={t('appName')} value="AwwadMobile" />
          <KeyValue label={t('version')} value={APP_VERSION} />
          <KeyValue label={t('build')} value={String(APP_VERSION_CODE)} />
          <KeyValue label="API" value="v1" />
        </Card>

        {user ? (
          <Button title={t('logout')} variant="danger" onPress={onLogout} style={styles.logout} />
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: spacing.lg,
  },
  message: {
    color: colors.success,
    marginBottom: spacing.md,
  },
  langRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  langButton: {
    flex: 1,
  },
  logout: {
    marginTop: spacing.lg,
  },
});
