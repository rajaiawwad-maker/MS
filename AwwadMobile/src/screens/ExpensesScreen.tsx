import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { api, firstErrorMessage } from '../lib/api';
import { formatDate, formatMoney, toApiDate, toNumber } from '../lib/formatters';
import { useT } from '../lib/i18n';
import { hasPermission } from '../lib/store';
import { colors, radius, spacing } from '../theme';
import type { Expense, ExpenseType } from '../types';
import { EmptyState, SegmentedField } from '../components/ui';
import type { RootStackParamList } from '../navigation/types';

type Tab = 'expenses' | 'types';
type Period = 'month' | 'year' | 'all';
type Nav = NativeStackNavigationProp<RootStackParamList>;

const PAGE_SIZE = 20;

export default function ExpensesScreen() {
  const t = useT();
  const navigation = useNavigation<Nav>();
  const [tab, setTab] = useState<Tab>('expenses');
  const [period, setPeriod] = useState<Period>('month');
  const [query, setQuery] = useState('');
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [types, setTypes] = useState<ExpenseType[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canManage = hasPermission('manage_expenses');
  const canManageTypes = hasPermission('manage_setup');

  const periodParams = useMemo(() => {
    const now = new Date();
    if (period === 'month') {
      return {
        date_from: toApiDate(new Date(now.getFullYear(), now.getMonth(), 1)),
        date_to: toApiDate(now),
      };
    }
    if (period === 'year') {
      return { date_from: toApiDate(new Date(now.getFullYear(), 0, 1)), date_to: toApiDate(now) };
    }
    return {} as Record<string, unknown>;
  }, [period]);

  const load = useCallback(async () => {
    setError(null);
    try {
      const params: Record<string, unknown> = { per_page: PAGE_SIZE, ...periodParams };
      if (query.trim()) {
        params.q = query.trim();
      }
      const [expensesResult, typesResult] = await Promise.all([
        api.getList<Expense>('/expenses', params),
        api.getList<ExpenseType>('/expense-types'),
      ]);
      setExpenses(expensesResult.data);
      setTypes(typesResult.data);
    } catch (err) {
      setError(firstErrorMessage(err));
    }
  }, [periodParams, query]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void load().finally(() => {
        if (active) {
          setLoading(false);
        }
      });
      return () => {
        active = false;
      };
    }, [load]),
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const total = useMemo(
    () => expenses.reduce((sum, item) => sum + toNumber(item.amount), 0),
    [expenses],
  );

  const openCreate = () => {
    if (tab === 'types') {
      navigation.navigate('ExpenseTypeForm', {});
    } else {
      navigation.navigate('ExpenseForm', {});
    }
  };

  const fabVisible = tab === 'types' ? canManageTypes : canManage;
  const emptyMessage = error ?? t('noData');

  return (
    <View style={styles.screen}>
      <View style={styles.tabs}>
        <Pressable
          style={[styles.tab, tab === 'expenses' && styles.tabActive]}
          onPress={() => setTab('expenses')}
        >
          <Text style={[styles.tabText, tab === 'expenses' && styles.tabTextActive]}>
            {t('expenses')}
          </Text>
        </Pressable>
        <Pressable
          style={[styles.tab, tab === 'types' && styles.tabActive]}
          onPress={() => setTab('types')}
        >
          <Text style={[styles.tabText, tab === 'types' && styles.tabTextActive]}>
            {t('expenseTypes')}
          </Text>
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : tab === 'types' ? (
        <FlatList
          data={types}
          keyExtractor={item => String(item.id)}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          renderItem={({ item }) => (
            <Pressable
              style={styles.row}
              disabled={!canManageTypes}
              onPress={() => navigation.navigate('ExpenseTypeForm', { expenseType: item })}
            >
              <View style={styles.rowMain}>
                <Text style={styles.rowTitle}>{item.name}</Text>
                {item.description ? <Text style={styles.rowSub}>{item.description}</Text> : null}
              </View>
              {canManageTypes ? <Text style={styles.chevron}>›</Text> : null}
            </Pressable>
          )}
          ListEmptyComponent={
            <EmptyState message={emptyMessage} onRetry={() => void onRefresh()} retryLabel={t('retry')} />
          }
        />
      ) : (
        <FlatList
          data={expenses}
          keyExtractor={item => String(item.id)}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          ListHeaderComponent={
            <View>
              <View style={styles.totalCard}>
                <Text style={styles.totalValue}>{formatMoney(total)}</Text>
                <Text style={styles.totalLabel}>{t('totalExpenses')}</Text>
              </View>
              <SegmentedField
                value={period}
                options={[
                  { label: t('thisMonth'), value: 'month' },
                  { label: t('thisYear'), value: 'year' },
                  { label: t('allTime'), value: 'all' },
                ]}
                onChange={setPeriod}
              />
              <View style={styles.searchBar}>
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  onSubmitEditing={() => void onRefresh()}
                  placeholder={t('search')}
                  placeholderTextColor={colors.muted}
                  style={styles.searchInput}
                  returnKeyType="search"
                  autoCorrect={false}
                />
              </View>
            </View>
          }
          renderItem={({ item }) => (
            <Pressable
              style={styles.row}
              disabled={!canManage}
              onPress={() => navigation.navigate('ExpenseForm', { expense: item })}
            >
              <View style={styles.rowMain}>
                <Text style={styles.rowTitle}>{item.type_name ?? '-'}</Text>
                <Text style={styles.rowSub}>{formatDate(item.date)}</Text>
                {item.description ? <Text style={styles.rowSub}>{item.description}</Text> : null}
                {item.booking_number ? (
                  <Text style={styles.rowSub}>#{item.booking_number}</Text>
                ) : null}
              </View>
              <View style={styles.rowRight}>
                <Text style={styles.amount}>{formatMoney(item.amount)}</Text>
                {item.payment_method ? (
                  <Text style={styles.method}>{item.payment_method}</Text>
                ) : null}
              </View>
              {canManage ? <Text style={styles.chevron}>›</Text> : null}
            </Pressable>
          )}
          ListEmptyComponent={
            <EmptyState message={emptyMessage} onRetry={() => void onRefresh()} retryLabel={t('retry')} />
          }
        />
      )}

      {fabVisible ? (
        <Pressable style={styles.fab} onPress={openCreate}>
          <Text style={styles.fabText}>+</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  tabs: {
    flexDirection: 'row',
    backgroundColor: colors.card,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  tab: {
    flex: 1,
    paddingVertical: spacing.md,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabActive: { borderBottomColor: colors.primary },
  tabText: { fontSize: 13, color: colors.muted, fontWeight: '600' },
  tabTextActive: { color: colors.primary },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  list: { padding: spacing.md, paddingBottom: 96 },
  totalCard: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  totalValue: { fontSize: 24, fontWeight: '800', color: colors.white },
  totalLabel: {
    fontSize: 12,
    color: colors.primarySoft,
    marginTop: spacing.xs,
    textTransform: 'uppercase',
  },
  searchBar: { marginBottom: spacing.md },
  searchInput: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    color: colors.text,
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
  rowMain: { flex: 1 },
  rowRight: { alignItems: 'flex-end', gap: spacing.xs },
  rowTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
  rowSub: { fontSize: 13, color: colors.muted, marginTop: 2 },
  amount: { fontSize: 15, fontWeight: '700', color: colors.text },
  method: { fontSize: 11, color: colors.muted },
  chevron: { fontSize: 22, color: colors.muted, marginLeft: spacing.sm, fontWeight: '300' },
  fab: {
    position: 'absolute',
    right: spacing.lg,
    bottom: spacing.lg,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
  fabText: { color: colors.white, fontSize: 28, lineHeight: 30, fontWeight: '300' },
});
