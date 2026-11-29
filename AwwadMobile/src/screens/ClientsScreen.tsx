import React, { useCallback, useEffect, useState } from 'react';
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
import { useT } from '../lib/i18n';
import { colors, radius, spacing } from '../theme';
import type { Client } from '../types';
import { Badge, EmptyState } from '../components/ui';
import type { RootStackParamList } from '../navigation/types';

type Nav = NativeStackNavigationProp<RootStackParamList>;

type ActiveFilter = '1' | '0' | '';

export default function ClientsScreen() {
  const t = useT();
  const navigation = useNavigation<Nav>();

  const [items, setItems] = useState<Client[]>([]);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState<ActiveFilter>('1');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (q: string, activeFilter: ActiveFilter) => {
    setError(null);
    try {
      const params: Record<string, unknown> = { per_page: 100 };
      if (q.trim()) {
        params.q = q.trim();
      }
      if (activeFilter !== '') {
        params.active = activeFilter;
      }
      const result = await api.getList<Client>('/clients', params);
      setItems(result.data);
    } catch (err) {
      setError(firstErrorMessage(err));
    }
  }, []);

  useEffect(() => {
    void load(query, active).finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load(query, active);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [active]),
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load(query, active);
    setRefreshing(false);
  }, [load, query, active]);

  const renderItem = ({ item }: { item: Client }) => (
    <Pressable style={styles.row} onPress={() => navigation.navigate('ClientDetail', { id: item.id })}>
      <View style={styles.rowMain}>
        <Text style={styles.rowTitle}>{item.name}</Text>
        <Text style={styles.rowSub}>{item.phone}</Text>
        {item.email ? <Text style={styles.rowSub}>{item.email}</Text> : null}
      </View>
      <View style={styles.rowRight}>
        <Badge
          label={`${item.bookings_count ?? 0} ${t('bookings')}`}
          color={colors.info}
        />
        {!item.active ? <Badge label={t('inactive')} color={colors.muted} /> : null}
      </View>
    </Pressable>
  );

  const filters: Array<{ label: string; value: ActiveFilter }> = [
    { label: t('active'), value: '1' },
    { label: t('inactive'), value: '0' },
    { label: t('all'), value: '' },
  ];

  return (
    <View style={styles.screen}>
      <View style={styles.searchBar}>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t('search')}
          placeholderTextColor={colors.muted}
          style={styles.searchInput}
          onSubmitEditing={() => void load(query, active)}
          returnKeyType="search"
        />
        <Pressable style={styles.searchButton} onPress={() => void load(query, active)}>
          <Text style={styles.searchButtonText}>{t('search')}</Text>
        </Pressable>
      </View>

      <View style={styles.chips}>
        {filters.map(filter => (
          <Pressable
            key={filter.label}
            style={[styles.chip, active === filter.value && styles.chipActive]}
            onPress={() => setActive(filter.value)}
          >
            <Text style={[styles.chipText, active === filter.value && styles.chipTextActive]}>
              {filter.label}
            </Text>
          </Pressable>
        ))}
      </View>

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
          ListEmptyComponent={
            <EmptyState message={error ?? t('noClients')} onRetry={() => void onRefresh()} retryLabel={t('retry')} />
          }
        />
      )}

      <Pressable style={styles.fab} onPress={() => navigation.navigate('ClientForm', {})}>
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
    flexDirection: 'row',
    padding: spacing.md,
    gap: spacing.sm,
    backgroundColor: colors.card,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  searchInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    minHeight: 42,
    color: colors.text,
    backgroundColor: colors.white,
  },
  searchButton: {
    backgroundColor: colors.primary,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.lg,
    justifyContent: 'center',
  },
  searchButtonText: {
    color: colors.white,
    fontWeight: '600',
  },
  chips: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.card,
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
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  rowMain: {
    flex: 1,
  },
  rowRight: {
    alignItems: 'flex-end',
    gap: spacing.xs,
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
  fabText: {
    color: colors.white,
    fontSize: 28,
    lineHeight: 30,
    fontWeight: '300',
  },
});
