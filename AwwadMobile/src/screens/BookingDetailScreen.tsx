import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Clipboard,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { api, firstErrorMessage } from '../lib/api';
import { formatDate, formatMoney, sanitizePhone, toApiDate, toNumber } from '../lib/formatters';
import { useT } from '../lib/i18n';
import { hasPermission, useStore } from '../lib/store';
import { bookingStatusColor, colors, radius, spacing } from '../theme';
import type { BookingDetail, BookingStatus } from '../types';
import { Badge, Button, Card, KeyValue, Screen, SectionTitle, TextField } from '../components/ui';
import { DateField, SelectField } from '../components/fields';
import type { RootStackParamList } from '../navigation/types';

type Nav = NativeStackNavigationProp<RootStackParamList>;
type DetailRoute = RouteProp<RootStackParamList, 'BookingDetail'>;

const EDITABLE_STATUSES: BookingStatus[] = [
  'Draft',
  'Quotation',
  'Confirmed',
  'Change Requested',
  'Event Completed',
  'Closed',
];

const PAYMENT_METHODS = ['Cash', 'Transfer', 'CliQ', 'Bank Transfer', 'Other'];

export default function BookingDetailScreen() {
  const t = useT();
  const navigation = useNavigation<Nav>();
  const route = useRoute<DetailRoute>();
  const id = route.params.id;

  const [booking, setBooking] = useState<BookingDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmUrl, setConfirmUrl] = useState<string | null>(null);
  const countryCode = useStore(state => state.whatsappCountryCode);

  const [paymentOpen, setPaymentOpen] = useState(false);
  const [paymentDate, setPaymentDate] = useState(new Date());
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [paymentReference, setPaymentReference] = useState('');
  const [paymentNotes, setPaymentNotes] = useState('');
  const [savingPayment, setSavingPayment] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const data = await api.get<BookingDetail>(`/bookings/${id}`);
      setBooking(data);
      let url = data.confirmation_url ?? null;
      if (!url && data.customer_confirmation_token) {
        const base = useStore.getState().baseUrl || '';
        const root = base.replace(/\/api(?:\/v\d+)?\/?$/, '');
        url = root ? `${root}/confirm.php?token=${data.customer_confirmation_token}` : null;
      }
      setConfirmUrl(url);
    } catch (err) {
      setError(firstErrorMessage(err));
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      void load().finally(() => setLoading(false));
    }, [load]),
  );

  const changeStatus = async (to: BookingStatus) => {
    if (!booking || booking.status === to) {
      return;
    }
    setBusy(true);
    try {
      await api.post(`/bookings/${id}/status`, { to });
      await load();
    } catch (err) {
      Alert.alert(t('error'), firstErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const cancelBooking = () => {
    Alert.alert(t('canceled'), `${t('cancel')}?`, [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('canceled'),
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          try {
            await api.post(`/bookings/${id}/cancel`);
            await load();
          } catch (err) {
            Alert.alert(t('error'), firstErrorMessage(err));
          } finally {
            setBusy(false);
          }
        },
      },
    ]);
  };

  const copyConfirmationUrl = (url: string) => {
    Clipboard.setString(url);
    Alert.alert(t('confirmationLink'), t('copied'));
  };

  const regenerateToken = async () => {
    setBusy(true);
    try {
      const result = await api.post<{ confirmation_url: string }>(`/bookings/${id}/regenerate_token`);
      let url = result.confirmation_url;
      if (!url && booking?.customer_confirmation_token) {
        const base = useStore.getState().baseUrl || '';
        const root = base.replace(/\/api(?:\/v\d+)?\/?$/, '');
        url = root ? `${root}/confirm.php?token=${booking.customer_confirmation_token}` : '';
      }
      setConfirmUrl(url);
      Alert.alert(t('confirmationLink'), url, [
        { text: t('copyLink'), onPress: () => copyConfirmationUrl(url) },
        { text: t('close'), style: 'cancel' },
      ]);
    } catch (err) {
      Alert.alert(t('error'), firstErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const shareOnWhatsApp = async () => {
    if (!booking) {
      return;
    }
    const digits = sanitizePhone(booking.client_phone, booking.client_country_code || countryCode);
    const itemsText = booking.items
      .map(item => `• ${item.item_type_name ?? `#${item.item_type_id}`} ×${item.quantity}`)
      .join('\n');
    const lines = [
      `*${t('bookingNumber')}* ${booking.booking_number}`,
      `${t('dateFrom')}: ${formatDate(booking.date_from)}`,
      `${t('dateTo')}: ${formatDate(booking.date_to)}`,
      booking.location ? `${t('location')}: ${booking.location}` : null,
      `${t('quotedAmount')}: ${formatMoney(booking.totals.quoted_amount)}`,
      itemsText ? `\n${itemsText}` : null,
      confirmUrl ? `\n${t('confirmPrompt')}\n${confirmUrl}` : null,
    ].filter((line): line is string => Boolean(line));
    const message = encodeURIComponent(lines.join('\n'));
    const appUrl = digits
      ? `whatsapp://send?phone=${digits}&text=${message}`
      : `whatsapp://send?text=${message}`;
    const webUrl = digits ? `https://wa.me/${digits}?text=${message}` : `https://wa.me/?text=${message}`;
    try {
      const supported = await Linking.canOpenURL(appUrl);
      await Linking.openURL(supported ? appUrl : webUrl);
    } catch {
      try {
        await Linking.openURL(webUrl);
      } catch {
        Alert.alert(t('error'), 'Could not open WhatsApp');
      }
    }
  };

  const openPaymentModal = () => {
    if (!booking) {
      return;
    }
    setPaymentDate(new Date());
    setPaymentAmount(booking.totals.pending > 0 ? booking.totals.pending.toFixed(2) : '');
    setPaymentMethod('Cash');
    setPaymentReference('');
    setPaymentNotes('');
    setPaymentOpen(true);
  };

  const submitPayment = async () => {
    const amount = toNumber(paymentAmount);
    if (amount <= 0) {
      Alert.alert(t('error'), t('amountGtZero'));
      return;
    }
    setSavingPayment(true);
    try {
      await api.post('/payments', {
        booking_id: id,
        payment_date: toApiDate(paymentDate),
        amount,
        payment_method: paymentMethod,
        reference: paymentReference.trim(),
        notes: paymentNotes.trim(),
      });
      setPaymentOpen(false);
      await load();
    } catch (err) {
      Alert.alert(t('error'), firstErrorMessage(err));
    } finally {
      setSavingPayment(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!booking) {
    return (
      <View style={styles.centered}>
        <Text style={styles.muted}>{error ?? t('noData')}</Text>
        <Button title={t('retry')} variant="outline" onPress={() => void load()} style={styles.retry} />
      </View>
    );
  }

  const canEdit = hasPermission('edit_bookings');
  const canCancel = hasPermission('cancel_bookings');
  const canRecordPayments = hasPermission('record_payments');

  return (
    <Screen padded={false}>
      <ScrollView contentContainerStyle={styles.content}>
        <Card>
          <View style={styles.header}>
            <Text style={styles.title}>{booking.booking_number}</Text>
            <Badge label={booking.status} color={bookingStatusColor(booking.status)} />
          </View>
          <KeyValue label={t('client')} value={booking.client_name ?? '-'} />
          <KeyValue label={t('phone')} value={booking.client_phone ?? '-'} />
          <KeyValue label={t('dateFrom')} value={formatDate(booking.date_from)} />
          <KeyValue label={t('dateTo')} value={formatDate(booking.date_to)} />
          {booking.location ? <KeyValue label={t('location')} value={booking.location} /> : null}
        </Card>

        <Card>
          <KeyValue label={t('quotedAmount')} value={formatMoney(booking.totals.quoted_amount)} />
          <KeyValue label={t('collected')} value={formatMoney(booking.totals.collected)} />
          <KeyValue
            label={t('pending')}
            value={formatMoney(booking.totals.pending)}
            valueStyle={{ color: colors.danger }}
          />
          <KeyValue label={t('djRakAmount')} value={formatMoney(booking.totals.dj_rak_amount)} />
        </Card>

        <SectionTitle>{t('items')}</SectionTitle>
        <Card>
          {booking.items.length === 0 ? (
            <Text style={styles.muted}>{t('noItems')}</Text>
          ) : (
            booking.items.map(item => (
              <View key={item.id} style={styles.itemRow}>
                <View style={styles.itemMain}>
                  <Text style={styles.itemName}>{item.item_type_name ?? `#${item.item_type_id}`}</Text>
                  <Text style={styles.muted}>
                    {item.quantity} × {formatMoney(item.rental_value)}
                  </Text>
                </View>
                <Text style={styles.amount}>
                  {formatMoney(Number(item.quantity) * Number(item.rental_value))}
                </Text>
              </View>
            ))
          )}
          {booking.items.length > 0 ? (
            <View style={styles.itemRow}>
              <Text style={styles.totalLabel}>{t('total')}</Text>
              <Text style={styles.amount}>{formatMoney(booking.totals.quoted_amount)}</Text>
            </View>
          ) : null}
        </Card>

        <SectionTitle>{t('payments')}</SectionTitle>
        <Card>
          {booking.payments.length === 0 ? (
            <Text style={styles.muted}>{t('noData')}</Text>
          ) : (
            booking.payments.map(payment => (
              <View key={payment.id} style={styles.itemRow}>
                <View style={styles.itemMain}>
                  <Text style={styles.itemName}>{payment.payment_method ?? 'Payment'}</Text>
                  <Text style={styles.muted}>{formatDate(payment.payment_date)}</Text>
                </View>
                <Text style={styles.amount}>{formatMoney(payment.amount)}</Text>
              </View>
            ))
          )}
        </Card>

        {confirmUrl ? (
          <>
            <SectionTitle>{t('confirmationLink')}</SectionTitle>
            <Card>
              <Text style={styles.link} selectable>
                {confirmUrl}
              </Text>
              <Button
                title={t('copyLink')}
                variant="outline"
                onPress={() => copyConfirmationUrl(confirmUrl)}
                style={styles.copyButton}
              />
            </Card>
          </>
        ) : null}

        {canEdit ? (
          <>
            <SectionTitle>{t('status')}</SectionTitle>
            <Card>
              <SelectField
                value={booking.status}
                options={EDITABLE_STATUSES.map(s => ({ label: s, value: s }))}
                onChange={value => void changeStatus(value)}
              />
            </Card>
          </>
        ) : null}

        <View style={styles.actions}>
          <Button
            title={t('shareWhatsapp')}
            variant="whatsapp"
            onPress={() => void shareOnWhatsApp()}
          />
          {canRecordPayments && booking.status !== 'Canceled' ? (
            <Button
              title={t('recordPayment')}
              variant="success"
              onPress={openPaymentModal}
            />
          ) : null}
          {canEdit && booking.status !== 'Canceled' ? (
            <Button
              title={t('editBooking')}
              variant="primary"
              onPress={() => navigation.navigate('BookingEdit', { id })}
            />
          ) : null}
          {canEdit ? (
            <Button
              title={t('confirmationLink')}
              variant="outline"
              onPress={() => void regenerateToken()}
              loading={busy}
            />
          ) : null}
          {canCancel && booking.status !== 'Canceled' ? (
            <Button title={t('canceled')} variant="danger" onPress={cancelBooking} loading={busy} />
          ) : null}
        </View>

        <Pressable onPress={() => navigation.goBack()} style={styles.back}>
          <Text style={styles.backText}>← {t('bookings')}</Text>
        </Pressable>
      </ScrollView>

      <Modal
        visible={paymentOpen}
        animationType="slide"
        onRequestClose={() => setPaymentOpen(false)}
      >
        <View style={styles.modalScreen}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{t('recordPayment')}</Text>
            <Pressable onPress={() => setPaymentOpen(false)}>
              <Text style={styles.modalClose}>{t('cancel')}</Text>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.modalContent} keyboardShouldPersistTaps="handled">
            <Card>
              <KeyValue label={t('quotedAmount')} value={formatMoney(booking.totals.quoted_amount)} />
              <KeyValue label={t('collected')} value={formatMoney(booking.totals.collected)} />
              <KeyValue
                label={t('pending')}
                value={formatMoney(booking.totals.pending)}
                valueStyle={{ color: colors.danger }}
              />
            </Card>
            <Card>
              <TextField
                label={t('amount')}
                value={paymentAmount}
                onChangeText={setPaymentAmount}
                keyboardType="numeric"
                placeholder="0.00"
              />
              <DateField label={t('paymentDate')} value={paymentDate} onChange={setPaymentDate} />
              <SelectField
                label={t('paymentMethod')}
                value={paymentMethod}
                options={PAYMENT_METHODS.map(method => ({ label: method, value: method }))}
                onChange={setPaymentMethod}
              />
              <TextField
                label={t('reference')}
                value={paymentReference}
                onChangeText={setPaymentReference}
                autoCapitalize="characters"
              />
              <TextField
                label={t('notes')}
                value={paymentNotes}
                onChangeText={setPaymentNotes}
                multiline
                autoCapitalize="sentences"
              />
            </Card>
            <Button title={t('savePayment')} onPress={() => void submitPayment()} loading={savingPayment} />
            <Button
              title={t('cancel')}
              variant="outline"
              onPress={() => setPaymentOpen(false)}
              style={styles.modalCancel}
            />
          </ScrollView>
        </View>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bg,
    padding: spacing.xl,
  },
  content: {
    padding: spacing.lg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
  },
  muted: {
    color: colors.muted,
    fontSize: 13,
  },
  link: {
    color: colors.primary,
    fontSize: 13,
    marginBottom: spacing.md,
  },
  copyButton: {
    marginTop: spacing.xs,
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  itemMain: {
    flex: 1,
  },
  itemName: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
  },
  amount: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  totalLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  actions: {
    marginTop: spacing.md,
    gap: spacing.md,
  },
  back: {
    marginTop: spacing.lg,
    alignItems: 'center',
  },
  backText: {
    color: colors.primary,
    fontWeight: '600',
  },
  retry: {
    marginTop: spacing.lg,
    minWidth: 160,
  },
  modalScreen: {
    flex: 1,
    backgroundColor: colors.bg,
    paddingTop: spacing.xl,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.md,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
  },
  modalClose: {
    fontSize: 15,
    color: colors.primary,
    fontWeight: '600',
  },
  modalContent: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl * 2,
  },
  modalCancel: {
    marginTop: spacing.md,
  },
});
