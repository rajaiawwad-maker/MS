import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { api, firstErrorMessage } from '../lib/api';
import { useT } from '../lib/i18n';
import { colors, radius, spacing } from '../theme';
import type { Client } from '../types';
import { Button, Card, Screen, SectionTitle, TextField } from '../components/ui';
import type { RootStackParamList } from '../navigation/types';

type Nav = NativeStackNavigationProp<RootStackParamList>;
type FormRoute = RouteProp<RootStackParamList, 'ClientForm'>;

export default function ClientFormScreen() {
  const t = useT();
  const navigation = useNavigation<Nav>();
  const route = useRoute<FormRoute>();
  const id = route.params?.id;
  const isEdit = typeof id === 'number';

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [altPhone, setAltPhone] = useState('');
  const [countryCode, setCountryCode] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');

  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!isEdit || id === undefined) {
      return;
    }
    setLoading(true);
    try {
      const client = await api.get<Client>(`/clients/${id}`);
      setName(client.name);
      setPhone(client.phone);
      setAltPhone(client.alt_phone ?? '');
      setCountryCode(client.country_code ?? '');
      setEmail(client.email ?? '');
      setAddress(client.address ?? '');
      setNotes(client.notes ?? '');
    } catch (err) {
      setError(firstErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id, isEdit]);

  useEffect(() => {
    void load();
  }, [load]);

  const onSubmit = async () => {
    setError(null);
    if (name.trim().length < 2 || phone.trim().length < 5) {
      setError(t('validationFailed'));
      return;
    }
    setSaving(true);
    const payload = {
      name: name.trim(),
      phone: phone.trim(),
      alt_phone: altPhone.trim(),
      country_code: countryCode.replace(/[^0-9]/g, ''),
      email: email.trim(),
      address: address.trim(),
      notes: notes.trim(),
    };
    try {
      if (isEdit && id !== undefined) {
        await api.put(`/clients/${id}`, payload);
      } else {
        await api.post('/clients', payload);
      }
      navigation.goBack();
    } catch (err) {
      Alert.alert(t('error'), firstErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <Screen padded={false}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <SectionTitle>{isEdit ? t('edit') : t('newClient')}</SectionTitle>
        <Card>
          <TextField label={t('name')} value={name} onChangeText={setName} autoCapitalize="words" />
          <TextField label={t('phone')} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
          <TextField label="Alt phone" value={altPhone} onChangeText={setAltPhone} keyboardType="phone-pad" />
          <TextField label={t('countryCode')} value={countryCode} onChangeText={setCountryCode} keyboardType="number-pad" />
          <TextField label={t('email')} value={email} onChangeText={setEmail} keyboardType="email-address" />
          <TextField label={t('address')} value={address} onChangeText={setAddress} autoCapitalize="sentences" />
          <TextField label={t('notes')} value={notes} onChangeText={setNotes} multiline autoCapitalize="sentences" />
        </Card>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Button title={t('saveClient')} onPress={onSubmit} loading={saving} />
        <Button title={t('cancel')} variant="outline" onPress={() => navigation.goBack()} style={styles.cancel} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bg,
  },
  content: {
    padding: spacing.lg,
  },
  error: {
    color: colors.danger,
    backgroundColor: '#fdecea',
    borderRadius: radius.sm,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  cancel: {
    marginTop: spacing.md,
  },
});
