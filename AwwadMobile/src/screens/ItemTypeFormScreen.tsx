import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { api, firstErrorMessage } from '../lib/api';
import { toNumber } from '../lib/formatters';
import { useT } from '../lib/i18n';
import { colors, radius, spacing } from '../theme';
import type { Category } from '../types';
import { Button, Card, Screen, SectionTitle, TextField } from '../components/ui';
import { SelectField } from '../components/fields';
import type { RootStackParamList } from '../navigation/types';

type Nav = NativeStackNavigationProp<RootStackParamList>;
type FormRoute = RouteProp<RootStackParamList, 'ItemTypeForm'>;

export default function ItemTypeFormScreen() {
  const t = useT();
  const navigation = useNavigation<Nav>();
  const route = useRoute<FormRoute>();
  const itemType = route.params?.itemType;
  const isEdit = Boolean(itemType);

  const [categories, setCategories] = useState<Category[]>([]);
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [name, setName] = useState(itemType?.name ?? '');
  const [categoryId, setCategoryId] = useState<number | null>(itemType?.category_id ?? null);
  const [quantity, setQuantity] = useState(
    itemType ? String(toNumber(itemType.quantity)) : '1',
  );
  const [dailyRate, setDailyRate] = useState(
    itemType ? String(toNumber(itemType.daily_rate)) : '',
  );
  const [hourlyRate, setHourlyRate] = useState(
    itemType ? String(toNumber(itemType.hourly_rate)) : '',
  );
  const [description, setDescription] = useState(itemType?.description ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadOptions = useCallback(async () => {
    setLoadingOptions(true);
    try {
      const result = await api.getList<Category>('/categories', { per_page: 100 });
      setCategories(result.data);
    } catch (err) {
      setError(firstErrorMessage(err));
    } finally {
      setLoadingOptions(false);
    }
  }, []);

  useEffect(() => {
    void loadOptions();
  }, [loadOptions]);

  const onSubmit = async () => {
    setError(null);
    if (name.trim().length < 2 || categoryId === null) {
      setError(t('validationFailed'));
      return;
    }
    setSaving(true);
    const payload = {
      name: name.trim(),
      category_id: categoryId,
      quantity: parseInt(quantity, 10) || 0,
      daily_rate: toNumber(dailyRate),
      hourly_rate: toNumber(hourlyRate),
      description: description.trim(),
    };
    try {
      if (isEdit && itemType) {
        await api.put(`/item-types/${itemType.id}`, payload);
      } else {
        await api.post('/item-types', payload);
      }
      navigation.goBack();
    } catch (err) {
      Alert.alert(t('error'), firstErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const onDelete = () => {
    if (!itemType) {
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
            await api.del(`/item-types/${itemType.id}`);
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

  if (loadingOptions) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <Screen padded={false}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <SectionTitle>{isEdit ? t('edit') : t('newItemType')}</SectionTitle>
        <Card>
          <TextField label={t('name')} value={name} onChangeText={setName} autoCapitalize="words" />
          <SelectField
            label={t('category')}
            value={categoryId}
            placeholder={t('selectCategory')}
            options={categories.map(c => ({ label: c.name, value: c.id }))}
            onChange={setCategoryId}
          />
          <TextField
            label={t('quantity')}
            value={quantity}
            onChangeText={setQuantity}
            keyboardType="number-pad"
          />
          <TextField
            label={t('dailyRate')}
            value={dailyRate}
            onChangeText={setDailyRate}
            keyboardType="numeric"
          />
          <TextField
            label={t('hourlyRate')}
            value={hourlyRate}
            onChangeText={setHourlyRate}
            keyboardType="numeric"
          />
          <TextField
            label={t('description')}
            value={description}
            onChangeText={setDescription}
            multiline
            autoCapitalize="sentences"
          />
        </Card>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Button title={t('saveItemType')} onPress={() => void onSubmit()} loading={saving} />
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
