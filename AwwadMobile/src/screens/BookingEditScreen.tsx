import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { api, firstErrorMessage } from '../lib/api';
import { formatMoney, fromApiDate, toApiDate, toNumber } from '../lib/formatters';
import { useT } from '../lib/i18n';
import { colors, radius, spacing } from '../theme';
import type { BookingDetail, BookingStatus, Client, ItemType } from '../types';
import { Button, Card, Screen, SectionTitle, SegmentedField, TextField } from '../components/ui';
import { ClientSearchField, DateField, SelectField } from '../components/fields';
import type { RootStackParamList } from '../navigation/types';

type Nav = NativeStackNavigationProp<RootStackParamList>;
type EditRoute = RouteProp<RootStackParamList, 'BookingEdit'>;

interface ItemRow {
  key: string;
  item_type_id: number | null;
  quantity: string;
  rental_value: string;
}

type PriceMode = 'perItem' | 'total';

const STATUSES: BookingStatus[] = [
  'Draft',
  'Quotation',
  'Confirmed',
  'Change Requested',
  'Event Completed',
  'Closed',
];

let rowCounter = 0;
function newRow(): ItemRow {
  rowCounter += 1;
  return { key: `row-${rowCounter}`, item_type_id: null, quantity: '1', rental_value: '' };
}

export default function BookingEditScreen() {
  const t = useT();
  const navigation = useNavigation<Nav>();
  const route = useRoute<EditRoute>();
  const id = route.params.id;

  const [clients, setClients] = useState<Client[]>([]);
  const [itemTypes, setItemTypes] = useState<ItemType[]>([]);
  const [loading, setLoading] = useState(true);

  const [clientId, setClientId] = useState<number | null>(null);
  const [dateFrom, setDateFrom] = useState(new Date());
  const [dateTo, setDateTo] = useState(new Date());
  const [status, setStatus] = useState<BookingStatus>('Quotation');
  const [rows, setRows] = useState<ItemRow[]>([newRow()]);
  const [priceMode, setPriceMode] = useState<PriceMode>('perItem');
  const [totalAmount, setTotalAmount] = useState('');
  const [djRakAmount, setDjRakAmount] = useState('');
  const [internalNotes, setInternalNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [booking, clientsResult, itemTypesResult] = await Promise.all([
        api.get<BookingDetail>(`/bookings/${id}`),
        api.getList<Client>('/clients', { active: '1', per_page: 100 }),
        api.getList<ItemType>('/item-types', { active: '1', per_page: 100 }),
      ]);
      setClients(clientsResult.data);
      setItemTypes(itemTypesResult.data);
      setClientId(booking.client_id);
      setDateFrom(fromApiDate(booking.date_from));
      setDateTo(fromApiDate(booking.date_to));
      setStatus(booking.status);
      setInternalNotes(booking.internal_notes ?? '');
      setDjRakAmount(String(toNumber(booking.totals.dj_rak_amount)));
      const itemRows: ItemRow[] = booking.items.map(item => ({
        key: `item-${item.id}`,
        item_type_id: item.item_type_id,
        quantity: String(item.quantity),
        rental_value: String(toNumber(item.rental_value)),
      }));
      setRows(itemRows.length > 0 ? itemRows : [newRow()]);
      const quoted = toNumber(booking.totals.quoted_amount);
      setTotalAmount(quoted ? String(quoted) : '');
      const allZeroRate = itemRows.length > 0 && itemRows.every(r => toNumber(r.rental_value) === 0);
      setPriceMode(allZeroRate && quoted > 0 ? 'total' : 'perItem');
    } catch (err) {
      setError(firstErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const quotedTotal = useMemo(() => {
    if (priceMode === 'total') {
      return toNumber(totalAmount);
    }
    return rows.reduce((sum, row) => sum + toNumber(row.quantity) * toNumber(row.rental_value), 0);
  }, [rows, priceMode, totalAmount]);

  const updateRow = (key: string, patch: Partial<ItemRow>) => {
    setRows(prev => prev.map(row => (row.key === key ? { ...row, ...patch } : row)));
  };

  const onSelectItemType = (key: string, itemTypeId: number) => {
    const itemType = itemTypes.find(it => it.id === itemTypeId);
    const rate = itemType ? String(toNumber(itemType.daily_rate)) : '';
    updateRow(key, { item_type_id: itemTypeId, rental_value: rate });
  };

  const onSubmit = async () => {
    setError(null);
    if (clientId === null) {
      setError(t('selectClient'));
      return;
    }
    const apiItems = rows
      .filter(row => row.item_type_id !== null)
      .map(row => ({
        item_type_id: row.item_type_id,
        quantity: parseInt(row.quantity, 10) || 0,
        rental_value: priceMode === 'total' ? 0 : toNumber(row.rental_value),
      }));
    if (apiItems.length === 0) {
      setError(t('addItem'));
      return;
    }
    if (apiItems.some(item => item.quantity < 1)) {
      setError(t('validationFailed'));
      return;
    }
    setSaving(true);
    try {
      await api.put(`/bookings/${id}`, {
        client_id: clientId,
        date_from: toApiDate(dateFrom),
        date_to: toApiDate(dateTo),
        quoted_amount: quotedTotal,
        dj_rak_amount: toNumber(djRakAmount),
        status,
        internal_notes: internalNotes.trim() || null,
        items: apiItems,
      });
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
        <Text style={styles.muted}>{t('loading')}</Text>
      </View>
    );
  }

  return (
    <Screen padded={false}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <SectionTitle>{t('editBooking')}</SectionTitle>
        <Card>
          <ClientSearchField
            label={t('client')}
            value={clientId}
            clients={clients}
            placeholder={t('selectClient')}
            onChange={setClientId}
          />
          <DateField label={t('dateFrom')} value={dateFrom} onChange={setDateFrom} />
          <DateField label={t('dateTo')} value={dateTo} onChange={setDateTo} />
          <SelectField
            label={t('status')}
            value={status}
            options={STATUSES.map(s => ({ label: s, value: s }))}
            onChange={setStatus}
          />
          <TextField
            label={t('notes')}
            value={internalNotes}
            onChangeText={setInternalNotes}
            multiline
            autoCapitalize="sentences"
          />
        </Card>

        <SectionTitle>{t('items')}</SectionTitle>
        <SegmentedField
          label={t('pricing')}
          value={priceMode}
          options={[
            { label: t('perItem'), value: 'perItem' },
            { label: t('total'), value: 'total' },
          ]}
          onChange={setPriceMode}
        />
        {rows.map(row => (
          <Card key={row.key}>
            <SelectField
              label={t('itemType')}
              value={row.item_type_id}
              placeholder={t('selectItemType')}
              options={itemTypes.map(it => ({ label: `${it.name} (${it.quantity})`, value: it.id }))}
              onChange={value => onSelectItemType(row.key, value)}
            />
            {priceMode === 'total' ? (
              <TextField
                label={t('quantity')}
                value={row.quantity}
                onChangeText={text => updateRow(row.key, { quantity: text })}
                keyboardType="number-pad"
              />
            ) : (
              <>
                <View style={styles.inlineFields}>
                  <View style={styles.inlineField}>
                    <TextField
                      label={t('quantity')}
                      value={row.quantity}
                      onChangeText={text => updateRow(row.key, { quantity: text })}
                      keyboardType="number-pad"
                    />
                  </View>
                  <View style={styles.inlineField}>
                    <TextField
                      label={t('rate')}
                      value={row.rental_value}
                      onChangeText={text => updateRow(row.key, { rental_value: text })}
                      keyboardType="numeric"
                    />
                  </View>
                </View>
                <View style={styles.lineTotalRow}>
                  <Text style={styles.muted}>{t('lineTotal')}</Text>
                  <Text style={styles.amount}>
                    {formatMoney(toNumber(row.quantity) * toNumber(row.rental_value))}
                  </Text>
                </View>
              </>
            )}
            {rows.length > 1 ? (
              <Pressable onPress={() => setRows(prev => prev.filter(r => r.key !== row.key))}>
                <Text style={styles.remove}>{t('remove')}</Text>
              </Pressable>
            ) : null}
          </Card>
        ))}

        <Button
          title={t('addItem')}
          variant="outline"
          onPress={() => setRows(prev => [...prev, newRow()])}
        />

        <Card style={styles.totalCard}>
          {priceMode === 'total' ? (
            <TextField
              label={t('totalAmount')}
              value={totalAmount}
              onChangeText={setTotalAmount}
              keyboardType="numeric"
              placeholder="0.00"
            />
          ) : null}
          <TextField
            label={t('djRakAmount')}
            value={djRakAmount}
            onChangeText={setDjRakAmount}
            keyboardType="numeric"
            placeholder="0.00"
          />
          <View style={styles.lineTotalRow}>
            <Text style={styles.totalLabel}>{t('quotedAmount')}</Text>
            <Text style={[styles.amount, styles.totalValue]}>{formatMoney(quotedTotal)}</Text>
          </View>
        </Card>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Button title={t('saveChanges')} onPress={onSubmit} loading={saving} />
        <Pressable onPress={() => navigation.goBack()} style={styles.back}>
          <Text style={styles.backText}>← {t('cancel')}</Text>
        </Pressable>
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
    paddingBottom: spacing.xl * 2,
  },
  inlineFields: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  inlineField: {
    flex: 1,
  },
  lineTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  muted: {
    color: colors.muted,
    fontSize: 13,
  },
  amount: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  totalCard: {
    marginTop: spacing.lg,
  },
  totalLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  totalValue: {
    color: colors.primary,
    fontSize: 18,
  },
  remove: {
    color: colors.danger,
    marginTop: spacing.sm,
    fontWeight: '600',
  },
  error: {
    color: colors.danger,
    backgroundColor: colors.dangerSoft,
    borderRadius: radius.sm,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  back: {
    marginTop: spacing.lg,
    alignItems: 'center',
  },
  backText: {
    color: colors.primary,
    fontWeight: '600',
  },
});
