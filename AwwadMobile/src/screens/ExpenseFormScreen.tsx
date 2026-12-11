import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { api, firstErrorMessage } from '../lib/api';
import { toApiDate, toNumber } from '../lib/formatters';
import { useT } from '../lib/i18n';
import { colors, radius, spacing } from '../theme';
import type { Booking, ExpenseType } from '../types';
import { Button, Card, Screen, SectionTitle, TextField } from '../components/ui';
import { DateField, SelectField } from '../components/fields';
import type { RootStackParamList } from '../navigation/types';

type Nav = NativeStackNavigationProp<RootStackParamList>;
type FormRoute = RouteProp<RootStackParamList, 'ExpenseForm'>;

const PAYMENT_METHODS = ['Cash', 'Transfer', 'CliQ', 'Bank Transfer', 'Other'];

export default function ExpenseFormScreen() {
  const t = useT();
  const navigation = useNavigation<Nav>();
  const route = useRoute<FormRoute>();
  const expense = route.params?.expense;
  const isEdit = Boolean(expense);

  const [types, setTypes] = useState<ExpenseType[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [typeId, setTypeId] = useState<number | null>(expense?.type_id ?? null);
  const [date, setDate] = useState(() => (expense?.date ? new Date(expense.date) : new Date()));
  const [amount, setAmount] = useState(expense ? String(toNumber(expense.amount)) : '');
  const [paymentMethod, setPaymentMethod] = useState<string | null>(
    expense?.payment_method ?? null,
  );
  const [bookingId, setBookingId] = useState<number>(expense?.booking_id ?? 0);
  const [description, setDescription] = useState(expense?.description ?? '');
  const [reference, setReference] = useState(expense?.reference ?? '');
  const [notes, setNotes] = useState(expense?.notes ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadOptions = useCallback(async () => {
    setLoadingOptions(true);
    try {
      const [typesResult, bookingsResult] = await Promise.all([
        api.getList<ExpenseType>('/expense-types'),
        api.getList<Booking>('/bookings', { per_page: 100 }),
      ]);
      setTypes(typesResult.data);
      setBookings(bookingsResult.data);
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
    if (typeId === null || toNumber(amount) <= 0) {
      setError(t('validationFailed'));
      return;
    }
    setSaving(true);
    const payload = {
      type_id: typeId,
      date: toApiDate(date),
      amount: toNumber(amount),
      payment_method: paymentMethod,
      booking_id: bookingId > 0 ? bookingId : null,
      description: description.trim(),
      reference: reference.trim(),
      notes: notes.trim(),
    };
    try {
      if (isEdit && expense) {
        await api.put(`/expenses/${expense.id}`, payload);
      } else {
        await api.post('/expenses', payload);
      }
      navigation.goBack();
    } catch (err) {
      Alert.alert(t('error'), firstErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const onDelete = () => {
    if (!expense) {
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
            await api.del(`/expenses/${expense.id}`);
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
        <SectionTitle>{isEdit ? t('editExpense') : t('newExpense')}</SectionTitle>
        <Card>
          <SelectField
            label={t('expenseType')}
            value={typeId}
            placeholder={t('selectExpenseType')}
            options={types.map(type => ({ label: type.name, value: type.id }))}
            onChange={setTypeId}
          />
          <DateField label={t('paymentDate')} value={date} onChange={setDate} />
          <TextField
            label={t('amount')}
            value={amount}
            onChangeText={setAmount}
            keyboardType="numeric"
          />
          <SelectField
            label={t('paymentMethod')}
            value={paymentMethod}
            placeholder="--"
            options={PAYMENT_METHODS.map(method => ({ label: method, value: method }))}
            onChange={setPaymentMethod}
          />
          <SelectField
            label={t('linkBooking')}
            value={bookingId}
            placeholder={t('noBooking')}
            options={[
              { label: t('noBooking'), value: 0 },
              ...bookings.map(booking => ({
                label: `${booking.booking_number} — ${booking.client_name ?? ''}`,
                value: booking.id,
              })),
            ]}
            onChange={setBookingId}
          />
          <TextField
            label={t('description')}
            value={description}
            onChangeText={setDescription}
            autoCapitalize="sentences"
          />
          <TextField
            label={t('reference')}
            value={reference}
            onChangeText={setReference}
            autoCapitalize="characters"
          />
          <TextField
            label={t('notes')}
            value={notes}
            onChangeText={setNotes}
            multiline
            autoCapitalize="sentences"
          />
        </Card>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Button title={t('saveExpense')} onPress={() => void onSubmit()} loading={saving} />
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
