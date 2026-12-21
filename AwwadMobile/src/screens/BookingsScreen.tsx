import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { api, firstErrorMessage } from '../lib/api';
import { formatDate, formatMoney } from '../lib/formatters';
import { useT } from '../lib/i18n';
import { bookingStatusColor, colors, paymentStatusColor, radius, shadow, spacing } from '../theme';
import type { Booking, BookingStatus } from '../types';
import { Badge, EmptyState } from '../components/ui';
import type { RootStackParamList } from '../navigation/types';

type Nav = NativeStackNavigationProp<RootStackParamList>;

const STATUSES: BookingStatus[] = [
  'Draft',
  'Quotation',
  'Confirmed',
  'Change Requested',
  'Event Completed',
  'Closed',
  'Canceled',
];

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

// Accepts dd/mm/yyyy (the app's display format), d/m/yyyy or yyyy-mm-dd and
// returns an ISO yyyy-mm-dd string so the API can filter by event date.
function parseSearchDate(input: string): string | null {
  const s = input.trim();
  if (!s) {
    return null;
  }
  const two = (n: number) => String(n).padStart(2, '0');
  const build = (year: number, month: number, day: number): string | null => {
    const d = new Date(year, month - 1, day);
    if (d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day) {
      return `${year}-${two(month)}-${two(day)}`;
    }
    return null;
  };
  let m = s.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})$/);
  if (m) {
    return build(Number(m[3]), Number(m[2]), Number(m[1]));
  }
  m = s.match(/^(\d{4})[/\-.](\d{1,2})[/\-.](\d{1,2})$/);
  if (m) {
    return build(Number(m[1]), Number(m[2]), Number(m[3]));
  }
  return null;
}

export default function BookingsScreen() {
  const t = useT();
  const navigation = useNavigation<Nav>();

  const [items, setItems] = useState<Booking[]>([]);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<BookingStatus | null>(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchPage = useCallback(
    async (nextPage: number, replace: boolean, q: string, statusFilter: BookingStatus | null) => {
      const params: Record<string, unknown> = { page: nextPage, per_page: 20 };
      const trimmed = q.trim();
      const isoDate = parseSearchDate(trimmed);
      if (isoDate) {
        params.active_from = isoDate;
        params.active_to = isoDate;
      } else if (trimmed) {
        params.q = trimmed;
      }
      if (statusFilter) {
        params.status = statusFilter;
      }
      const result = await api.getList<Booking>('/bookings', params);
      setItems(prev => (replace ? result.data : [...prev, ...result.data]));
      setHasMore(nextPage < (result.pagination?.total_pages ?? 0));
      setPage(nextPage);
    },
    [],
  );

  const reload = useCallback(
    async (q: string, statusFilter: BookingStatus | null) => {
      setError(null);
      try {
        await fetchPage(1, true, q, statusFilter);
      } catch (err) {
        setError(firstErrorMessage(err));
      }
    },
    [fetchPage],
  );

  useEffect(() => {
    void reload(query, status).finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useFocusEffect(
    useCallback(() => {
      void reload(query, status);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [status]),
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await reload(query, status);
    setRefreshing(false);
  }, [reload, query, status]);

  const onEndReached = useCallback(async () => {
    if (loadingMore || !hasMore || loading || refreshing) {
      return;
    }
    setLoadingMore(true);
    try {
      await fetchPage(page + 1, false, query, status);
    } catch (err) {
      setError(firstErrorMessage(err));
    } finally {
      setLoadingMore(false);
    }
  }, [loadingMore, hasMore, loading, refreshing, fetchPage, page, query, status]);

  const searchDate = parseSearchDate(query);

  const clearDateSearch = () => {
    setQuery('');
    void reload('', status);
  };

  const renderItem = ({ item }: { item: Booking }) => {
    const payLabel = paymentStatusLabel(t, item.payment_status);
    return (
      <Pressable
        style={[styles.row, { borderLeftColor: bookingStatusColor(item.status) }]}
        onPress={() => navigation.navigate('BookingDetail', { id: item.id })}
      >
        <View style={styles.rowMain}>
          <Text style={styles.rowTitle}>{item.booking_number}</Text>
          <Text style={styles.rowSub}>{item.client_name}</Text>
          <Text style={styles.rowSub}>
            {formatDate(item.date_from)} → {formatDate(item.date_to)}
          </Text>
          {payLabel ? (
            <View style={styles.payBadge}>
              <Badge label={payLabel} color={paymentStatusColor(item.payment_status)} />
            </View>
          ) : null}
        </View>
        <View style={styles.rowRight}>
          <Badge label={item.status} color={bookingStatusColor(item.status)} />
          <Text style={styles.amount}>{formatMoney(item.quoted_amount)}</Text>
        </View>
      </Pressable>
    );
  };

  return (
    <View style={styles.screen}>
      <View style={styles.searchBar}>
        <View style={styles.searchRow}>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t('searchBookings')}
            placeholderTextColor={colors.muted}
            style={styles.searchInput}
            onSubmitEditing={() => void reload(query, status)}
            returnKeyType="search"
          />
          <Pressable style={styles.searchButton} onPress={() => void reload(query, status)}>
            <Text style={styles.searchButtonText}>{t('search')}</Text>
          </Pressable>
        </View>
        {searchDate ? (
          <Pressable style={styles.dateChip} onPress={clearDateSearch}>
            <Text style={styles.dateChipText}>📅 {formatDate(searchDate)}</Text>
            <Text style={styles.dateChipClear}>✕</Text>
          </Pressable>
        ) : null}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.chips}
        contentContainerStyle={styles.chipsContent}
      >
        <Pressable
          style={[styles.chip, status === null && styles.chipActive]}
          onPress={() => setStatus(null)}
        >
          <Text style={[styles.chipText, status === null && styles.chipTextActive]}>{t('all')}</Text>
        </Pressable>
        {STATUSES.map(s => (
          <Pressable
            key={s}
            style={[styles.chip, status === s && styles.chipActive]}
            onPress={() => setStatus(s)}
          >
            <Text style={[styles.chipText, status === s && styles.chipTextActive]}>{s}</Text>
          </Pressable>
        ))}
      </ScrollView>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={item => String(item.id)}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          onEndReached={onEndReached}
          onEndReachedThreshold={0.4}
          ListEmptyComponent={
            <EmptyState message={error ?? t('noBookings')} onRetry={() => void onRefresh()} retryLabel={t('retry')} />
          }
          ListFooterComponent={
            loadingMore ? <ActivityIndicator style={styles.footer} color={colors.primary} /> : undefined
          }
        />
      )}

      <Pressable style={styles.fab} onPress={() => navigation.navigate('BookingCreate')}>
        <Text style={styles.fabText}>+</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  searchBar: {
    padding: spacing.md,
    backgroundColor: colors.card,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  searchRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  dateChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.sm,
    marginTop: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
  },
  dateChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary,
  },
  dateChipClear: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
  },
  searchInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    minHeight: 46,
    color: colors.text,
    backgroundColor: colors.white,
  },
  searchButton: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    justifyContent: 'center',
  },
  searchButtonText: {
    color: colors.white,
    fontWeight: '600',
  },
  chips: {
    flexGrow: 0,
    flexShrink: 0,
    backgroundColor: colors.card,
  },
  chipsContent: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
    alignItems: 'center',
  },
  chip: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    backgroundColor: colors.white,
  },
  chipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipText: {
    fontSize: 13,
    color: colors.text,
  },
  chipTextActive: {
    color: colors.white,
    fontWeight: '600',
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: {
    padding: spacing.md,
    paddingBottom: 96,
  },
  row: {
    flexDirection: 'row',
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderLeftWidth: 4,
    borderColor: colors.border,
    padding: spacing.lg,
    marginBottom: spacing.md,
    ...shadow.card,
  },
  rowMain: {
    flex: 1,
  },
  rowRight: {
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginLeft: spacing.sm,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  rowSub: {
    fontSize: 13,
    color: colors.muted,
    marginTop: 2,
  },
  payBadge: {
    marginTop: spacing.xs,
  },
  amount: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
    marginTop: spacing.sm,
  },
  footer: {
    paddingVertical: spacing.lg,
  },
  fab: {
    position: 'absolute',
    right: spacing.lg,
    bottom: spacing.lg,
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.floating,
  },
  fabText: {
    color: colors.white,
    fontSize: 28,
    lineHeight: 30,
    fontWeight: '300',
  },
});
