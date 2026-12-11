import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { api, firstErrorMessage } from '../lib/api';
import { useT } from '../lib/i18n';
import { colors, radius, spacing } from '../theme';
import { Button, Card, Screen, SectionTitle, TextField } from '../components/ui';
import type { RootStackParamList } from '../navigation/types';

type Nav = NativeStackNavigationProp<RootStackParamList>;
type FormRoute = RouteProp<RootStackParamList, 'ExpenseTypeForm'>;

export default function ExpenseTypeFormScreen() {
  const t = useT();
  const navigation = useNavigation<Nav>();
  const route = useRoute<FormRoute>();
  const expenseType = route.params?.expenseType;
  const isEdit = Boolean(expenseType);

  const [name, setName] = useState(expenseType?.name ?? '');
  const [description, setDescription] = useState(expenseType?.description ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async () => {
    setError(null);
    if (name.trim().length < 2) {
      setError(t('validationFailed'));
      return;
    }
    setSaving(true);
    const payload = { name: name.trim(), description: description.trim() };
    try {
      if (isEdit && expenseType) {
        await api.put(`/expense-types/${expenseType.id}`, payload);
      } else {
        await api.post('/expense-types', payload);
      }
      navigation.goBack();
    } catch (err) {
      Alert.alert(t('error'), firstErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const onDelete = () => {
    if (!expenseType) {
      return;
    }
    Alert.alert(t('delete'), t('deleteConfirm'), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('delete'),
        style: 'destructive',
        onPress: async () => {
          setSaving(true);
          try {
            await api.del(`/expense-types/${expenseType.id}`);
            navigation.goBack();
          } catch (err) {
            Alert.alert(t('error'), firstErrorMessage(err));
          } finally {
            setSaving(false);
          }
        },
      },
    ]);
  };

  return (
    <Screen padded={false}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <SectionTitle>{isEdit ? t('edit') : t('newExpenseType')}</SectionTitle>
        <Card>
          <TextField label={t('name')} value={name} onChangeText={setName} autoCapitalize="words" />
          <TextField
            label={t('description')}
            value={description}
            onChangeText={setDescription}
            multiline
            autoCapitalize="sentences"
          />
        </Card>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Button title={t('saveExpenseType')} onPress={() => void onSubmit()} loading={saving} />
        {isEdit ? (
          <Button title={t('delete')} variant="danger" onPress={onDelete} style={styles.delete} />
        ) : null}
        <Button
          title={t('cancel')}
          variant="outline"
          onPress={() => navigation.goBack()}
          style={styles.cancel}
        />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg },
  error: {
    color: colors.danger,
    backgroundColor: colors.dangerSoft,
    borderRadius: radius.sm,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  delete: { marginTop: spacing.md },
  cancel: { marginTop: spacing.md },
});
