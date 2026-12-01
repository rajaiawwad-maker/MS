import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { api, firstErrorMessage } from '../lib/api';
import { useT } from '../lib/i18n';
import { colors, radius, spacing } from '../theme';
import { Button, Card, Screen, SectionTitle, TextField } from '../components/ui';
import type { RootStackParamList } from '../navigation/types';

type Nav = NativeStackNavigationProp<RootStackParamList>;
type FormRoute = RouteProp<RootStackParamList, 'CategoryForm'>;

export default function CategoryFormScreen() {
  const t = useT();
  const navigation = useNavigation<Nav>();
  const route = useRoute<FormRoute>();
  const category = route.params?.category;
  const isEdit = Boolean(category);

  const [name, setName] = useState(category?.name ?? '');
  const [description, setDescription] = useState(category?.description ?? '');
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
      if (isEdit && category) {
        await api.put(`/categories/${category.id}`, payload);
      } else {
        await api.post('/categories', payload);
      }
      navigation.goBack();
    } catch (err) {
      Alert.alert(t('error'), firstErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const onDelete = () => {
    if (!category) {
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
            await api.del(`/categories/${category.id}`);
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
        <SectionTitle>{isEdit ? t('edit') : t('newCategory')}</SectionTitle>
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

        <Button title={t('saveCategory')} onPress={() => void onSubmit()} loading={saving} />
        {isEdit ? (
          <Button
            title={t('delete')}
            variant="danger"
            onPress={onDelete}
            style={styles.delete}
          />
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
  content: {
    padding: spacing.lg,
  },
  error: {
    color: colors.danger,
    backgroundColor: colors.dangerSoft,
    borderRadius: radius.sm,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  delete: {
    marginTop: spacing.md,
  },
  cancel: {
    marginTop: spacing.md,
  },
});
