import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { api, firstErrorMessage } from '../lib/api';
import { formatDate, formatMoney } from '../lib/formatters';
import { useT } from '../lib/i18n';
import { hasPermission } from '../lib/store';
import { bookingStatusColor, colors, paymentStatusColor, radius, spacing } from '../theme';
import type { Client, ClientStatement } from '../types';
import { Badge, Button, Card, KeyValue, Screen, SectionTitle } from '../components/ui';
import type { RootStackParamList } from '../navigation/types';

type Nav = NativeStackNavigationProp<RootStackParamList>;
type DetailRoute = RouteProp<RootStackParamList, 'ClientDetail'>;

function paymentStatusLabel(
  t: (key: string) => string,
  status?: string | null,
): string | null {
  switch (status) {
    case 'Fully Collected':
      return t('collected');
    case 'Partially Collected':
      return t('partiallyCollected');
    case 'Not Collected':
      return t('notCollected');
    case 'Canceled':
      return t('canceled');
    default:
      return null;
  }
}

export default function ClientDetailScreen() {
  const t = useT();
  const navigation = useNavigation<Nav>();
  const route = useRoute<DetailRoute>();
  const id = route.params.id;

  const [client, setClient] = useState<Client | null>(null);
  const [statement, setStatement] = useState<ClientStatement | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statementError, setStatementError] = useState<string | null>(null);

  const loadClient = useCallback(async () => {
    setError(null);
    try {
      const clientData = await api.get<Client>(`/clients/${id}`);
      setClient(clientData);
    } catch (err) {
      setError(firstErrorMessage(err));
    }
  }, [id]);

  const loadStatement = useCallback(async () => {
    setStatementError(null);
    try {
      const statementData = await api.get<ClientStatement>(`/clients/${id}/statement`);
      setStatement(statementData);
    } catch (err) {
      setStatement(null);
      setStatementError(firstErrorMessage(err));
    }
  }, [id]);

  const load = useCallback(
    () => Promise.all([loadClient(), loadStatement()]),
    [loadClient, loadStatement],
  );

  useEffect(() => {
    void load().finally(() => setLoading(false));
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!client) {
    return (
      <View style={styles.centered}>
        <Text style={styles.muted}>{error ?? t('noData')}</Text>
        <Button title={t('retry')} variant="outline" onPress={() => void load()} style={styles.retry} />
      </View>
    );
  }

  const summary = statement?.summary;

  return (
    <Screen padded={false}>
      <ScrollView contentContainerStyle={styles.content}>
        <Card>
          <View style={styles.header}>
            <Text style={styles.title}>{client.name}</Text>
            {!client.active ? <Badge label={t('inactive')} color={colors.muted} /> : null}
          </View>
          <KeyValue label={t('phone')} value={client.phone} />
          {client.country_code ? <KeyValue label={t('countryCode')} value={client.country_code} /> : null}
          {client.alt_phone ? <KeyValue label="Alt phone" value={client.alt_phone} /> : null}
          <KeyValue label={t('email')} value={client.email ?? '-'} />
          <KeyValue label={t('address')} value={client.address ?? '-'} />
          {client.notes ? <KeyValue label={t('notes')} value={client.notes} /> : null}
        </Card>

        <SectionTitle>{t('statement')}</SectionTitle>
        {statementError ? (
          <Text style={styles.muted}>{statementError}</Text>
        ) : (
          <>
            <View style={styles.summaryRow}>
              <View style={styles.summaryCell}>
                <Text style={styles.summaryValue}>{formatMoney(summary?.booked)}</Text>
                <Text style={styles.summaryLabel}>{t('totalQuoted')}</Text>
              </View>
              <View style={styles.summaryCell}>
                <Text style={[styles.summaryValue, { color: colors.success }]}>
                  {formatMoney(summary?.collected)}
                </Text>
                <Text style={styles.summaryLabel}>{t('collected')}</Text>
              </View>
              <View style={styles.summaryCell}>
                <Text style={[styles.summaryValue, { color: colors.danger }]}>
                  {formatMoney(summary?.pending)}
                </Text>
                <Text style={styles.summaryLabel}>{t('pending')}</Text>
              </View>
            </View>

            <SectionTitle>{t('recentBookings')}</SectionTitle>
            <Card>
              {(statement?.recent_bookings ?? []).length === 0 ? (
                <Text style={styles.muted}>{t('noBookings')}</Text>
              ) : (
                statement?.recent_bookings.map(booking => {
                  const payLabel = paymentStatusLabel(t, booking.payment_status);
                  return (
                    <Pressable
                      key={booking.id}
                      style={styles.row}
                      onPress={() => navigation.navigate('BookingDetail', { id: booking.id })}
                    >
                      <View style={styles.rowMain}>
                        <Text style={styles.rowTitle}>{booking.booking_number}</Text>
                        <Text style={styles.muted}>{formatDate(booking.date_from)}</Text>
                        {payLabel ? (
                          <View style={styles.payBadge}>
                            <Badge
                              label={payLabel}
                              color={paymentStatusColor(booking.payment_status)}
                            />
                          </View>
                        ) : null}
                      </View>
                      <View style={styles.rowRight}>
                        <Badge label={booking.status} color={bookingStatusColor(booking.status)} />
                        <Text style={styles.amount}>{formatMoney(booking.quoted_amount)}</Text>
                      </View>
                      <Text style={styles.chevron}>›</Text>
                    </Pressable>
                  );
                })
              )}
            </Card>

            <SectionTitle>{t('recentPayments')}</SectionTitle>
            <Card>
              {(statement?.recent_payments ?? []).length === 0 ? (
                <Text style={styles.muted}>{t('noData')}</Text>
              ) : (
                statement?.recent_payments.map(payment => (
                  <View key={payment.id} style={styles.row}>
                    <View style={styles.rowMain}>
                      <Text style={styles.rowTitle}>{payment.payment_method ?? 'Payment'}</Text>
                      <Text style={styles.muted}>{formatDate(payment.payment_date)}</Text>
                    </View>
                    <Text style={styles.amount}>{formatMoney(payment.amount)}</Text>
                  </View>
                ))
              )}
            </Card>
          </>
        )}

        {hasPermission('manage_clients') ? (
          <Button
            title={t('edit')}
            onPress={() => navigation.navigate('ClientForm', { id })}
            style={styles.edit}
          />
        ) : null}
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
    flexShrink: 1,
  },
  muted: {
    color: colors.muted,
    fontSize: 13,
  },
  summaryRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  summaryCell: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    alignItems: 'center',
  },
  summaryValue: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  summaryLabel: {
    fontSize: 11,
    color: colors.muted,
    marginTop: spacing.xs,
    textTransform: 'uppercase',
    textAlign: 'center',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  rowMain: {
    flex: 1,
  },
  rowRight: {
    alignItems: 'flex-end',
    gap: spacing.xs,
  },
  rowTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
  },
  payBadge: {
    marginTop: spacing.xs,
  },
  amount: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  chevron: {
    fontSize: 22,
    color: colors.muted,
    marginLeft: spacing.sm,
  },
  edit: {
    marginTop: spacing.lg,
  },
  retry: {
    marginTop: spacing.lg,
    minWidth: 160,
  },
});
