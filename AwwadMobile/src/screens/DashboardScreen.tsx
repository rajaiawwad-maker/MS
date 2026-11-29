import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { api, firstErrorMessage } from '../lib/api';
import { formatDate, formatMoney } from '../lib/formatters';
import { useT } from '../lib/i18n';
import { bookingStatusColor, colors, radius, spacing } from '../theme';
import type { DashboardStats } from '../types';
import { Badge } from '../components/ui';
import type { RootStackParamList } from '../navigation/types';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export default function DashboardScreen() {
  const t = useT();
  const navigation = useNavigation<Nav>();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const data = await api.get<DashboardStats>('/dashboard/stats');
      setStats(data);
    } catch (err) {
      setError(firstErrorMessage(err));
    }
  }, []);

  useEffect(() => {
    void load().finally(() => setLoading(false));
  }, [load]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  if (loading) {
    return (
      <View style={styles.centered}>
        <Text style={styles.muted}>{t('loading')}</Text>
      </View>
    );
  }

  if (error && !stats) {
    return (
      <View style={styles.centered}>
        <Text style={styles.muted}>{error}</Text>
        <Text style={styles.retry} onPress={() => void onRefresh()}>
          {t('retry')}
        </Text>
      </View>
    );
  }

  const kpis: Array<{ label: string; value: string; accent: string }> = [
    { label: t('totalBookings'), value: String(stats?.total_bookings ?? 0), accent: colors.primary },
    { label: t('totalQuoted'), value: formatMoney(stats?.total_quoted), accent: colors.info },
    { label: t('collected'), value: formatMoney(stats?.collected), accent: colors.success },
    { label: t('pending'), value: formatMoney(stats?.pending_balance), accent: colors.warning },
    { label: t('djRakAmount'), value: formatMoney(stats?.dj_rak_amount), accent: colors.dark },
    { label: t('collectionRate'), value: `${stats?.collection_pct ?? 0}%`, accent: colors.primary },
  ];

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <View style={styles.kpiGrid}>
        {kpis.map(kpi => (
          <View key={kpi.label} style={styles.kpiCell}>
            <View style={styles.kpiNav}>
              <Text style={[styles.kpiValue, { color: kpi.accent }]} numberOfLines={1}>
                {kpi.value}
              </Text>
              <Text style={styles.kpiLabel} numberOfLines={2}>
                {kpi.label}
              </Text>
            </View>
          </View>
        ))}
      </View>

      <Text style={styles.section}>{t('upcomingBookings')}</Text>
      {(stats?.recent.upcoming_bookings ?? []).length === 0 ? (
        <Text style={styles.muted}>{t('noBookings')}</Text>
      ) : (
        stats?.recent.upcoming_bookings.map(booking => (
          <Pressable
            key={booking.id}
            style={styles.row}
            onPress={() => navigation.navigate('BookingDetail', { id: booking.id })}
          >
            <View style={styles.rowMain}>
              <Text style={styles.rowTitle}>{booking.booking_number}</Text>
              <Text style={styles.rowSub}>{booking.client_name}</Text>
              <Text style={styles.rowSub}>
                {formatDate(booking.date_from)} → {formatDate(booking.date_to)}
              </Text>
            </View>
            <Badge label={booking.status} color={bookingStatusColor(booking.status)} />
          </Pressable>
        ))
      )}

      <Text style={styles.section}>{t('topClients')}</Text>
      {(stats?.recent.top_clients ?? []).length === 0 ? (
        <Text style={styles.muted}>{t('noData')}</Text>
      ) : (
        stats?.recent.top_clients.map(client => (
          <View key={client.id} style={styles.row}>
            <View style={styles.rowMain}>
              <Text style={styles.rowTitle}>{client.name}</Text>
              <Text style={styles.rowSub}>
                {client.booking_count} {t('bookings')}
              </Text>
            </View>
            <Text style={styles.amount}>{formatMoney(client.total_value)}</Text>
          </View>
        ))
      )}

      <Text style={styles.section}>{t('pendingPayments')}</Text>
      {(stats?.recent.pending_payments ?? []).length === 0 ? (
        <Text style={styles.muted}>{t('noData')}</Text>
      ) : (
        stats?.recent.pending_payments.map(item => {
          const pending = Number(item.quoted_amount) - Number(item.collected);
          return (
            <Pressable
              key={item.id}
              style={styles.row}
              onPress={() => navigation.navigate('BookingDetail', { id: item.id })}
            >
              <View style={styles.rowMain}>
                <Text style={styles.rowTitle}>{item.booking_number}</Text>
                <Text style={styles.rowSub}>{item.client_name}</Text>
              </View>
              <Text style={[styles.amount, { color: colors.danger }]}>{formatMoney(pending)}</Text>
            </Pressable>
          );
        })
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    padding: spacing.lg,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    backgroundColor: colors.bg,
  },
  muted: {
    color: colors.muted,
    paddingVertical: spacing.sm,
  },
  retry: {
    color: colors.primary,
    marginTop: spacing.md,
    fontWeight: '600',
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  kpiCell: {
    width: '48%',
    marginBottom: spacing.md,
  },
  kpiNav: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderLeftWidth: 4,
    borderLeftColor: colors.primary,
    padding: spacing.md,
  },
  kpiValue: {
    fontSize: 20,
    fontWeight: '700',
  },
  kpiLabel: {
    fontSize: 11,
    color: colors.muted,
    marginTop: spacing.xs,
    textTransform: 'uppercase',
  },
  section: {
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    color: colors.muted,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  rowMain: {
    flex: 1,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text,
  },
  rowSub: {
    fontSize: 13,
    color: colors.muted,
    marginTop: 2,
  },
  amount: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
});
