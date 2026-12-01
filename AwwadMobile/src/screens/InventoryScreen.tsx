import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { api, firstErrorMessage } from '../lib/api';
import { formatMoney } from '../lib/formatters';
import { useT } from '../lib/i18n';
import { hasPermission } from '../lib/store';
import { colors, itemStatusColor, radius, spacing } from '../theme';
import type { Category, InventoryItem, ItemType } from '../types';
import { Badge, EmptyState } from '../components/ui';
import type { RootStackParamList } from '../navigation/types';

type Tab = 'categories' | 'itemTypes' | 'items';
type Nav = NativeStackNavigationProp<RootStackParamList>;

export default function InventoryScreen() {
  const t = useT();
  const navigation = useNavigation<Nav>();
  const [tab, setTab] = useState<Tab>('itemTypes');
  const [categories, setCategories] = useState<Category[]>([]);
  const [itemTypes, setItemTypes] = useState<ItemType[]>([]);
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [categoriesResult, itemTypesResult, itemsResult] = await Promise.all([
        api.getList<Category>('/categories', { per_page: 100 }),
        api.getList<ItemType>('/item-types', { active: '1', per_page: 100 }),
        api.getList<InventoryItem>('/inventory-items', { per_page: 100 }),
      ]);
      setCategories(categoriesResult.data);
      setItemTypes(itemTypesResult.data);
      setItems(itemsResult.data);
    } catch (err) {
      setError(firstErrorMessage(err));
    }
  }, []);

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

  const tabs: Array<{ key: Tab; label: string }> = [
    { key: 'categories', label: t('categories') },
    { key: 'itemTypes', label: t('itemTypes') },
    { key: 'items', label: t('inventoryItems') },
  ];

  const emptyMessage =
    error ?? (tab === 'categories' ? t('noData') : tab === 'itemTypes' ? t('noItems') : t('noItems'));

  const canManageSetup = hasPermission('manage_setup');
  const canCreate = canManageSetup && (tab === 'categories' || tab === 'itemTypes');

  const openCreate = () => {
    if (tab === 'categories') {
      navigation.navigate('CategoryForm', {});
    } else if (tab === 'itemTypes') {
      navigation.navigate('ItemTypeForm', {});
    }
  };

  return (
    <View style={styles.screen}>
      <View style={styles.tabs}>
        {tabs.map(item => (
          <Pressable
            key={item.key}
            style={[styles.tab, tab === item.key && styles.tabActive]}
            onPress={() => setTab(item.key)}
          >
            <Text style={[styles.tabText, tab === item.key && styles.tabTextActive]}>{item.label}</Text>
          </Pressable>
        ))}
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : tab === 'categories' ? (
        <FlatList
          data={categories}
          keyExtractor={item => String(item.id)}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          renderItem={({ item }) => (
            <Pressable
              style={styles.row}
              disabled={!canManageSetup}
              onPress={() => navigation.navigate('CategoryForm', { category: item })}
            >
              <View style={styles.rowMain}>
                <Text style={styles.rowTitle}>{item.name}</Text>
                {item.description ? <Text style={styles.rowSub}>{item.description}</Text> : null}
              </View>
              {canManageSetup ? <Text style={styles.chevron}>›</Text> : null}
            </Pressable>
          )}
          ListEmptyComponent={
            <EmptyState message={emptyMessage} onRetry={() => void onRefresh()} retryLabel={t('retry')} />
          }
        />
      ) : tab === 'itemTypes' ? (
        <FlatList
          data={itemTypes}
          keyExtractor={item => String(item.id)}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          renderItem={({ item }) => (
            <Pressable
              style={styles.row}
              disabled={!canManageSetup}
              onPress={() => navigation.navigate('ItemTypeForm', { itemType: item })}
            >
              <View style={styles.rowMain}>
                <Text style={styles.rowTitle}>{item.name}</Text>
                <Text style={styles.rowSub}>{item.category_name ?? '-'}</Text>
              </View>
              <View style={styles.rowRight}>
                <Badge label={`${item.quantity} ${t('totalUnits')}`} color={colors.info} />
                <Text style={styles.amount}>{formatMoney(item.daily_rate)}</Text>
              </View>
              {canManageSetup ? <Text style={styles.chevron}>›</Text> : null}
            </Pressable>
          )}
          ListEmptyComponent={
            <EmptyState message={emptyMessage} onRetry={() => void onRefresh()} retryLabel={t('retry')} />
          }
        />
      ) : (
        <FlatList
          data={items}
          keyExtractor={item => String(item.id)}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          renderItem={({ item }) => (
            <View style={styles.row}>
              <View style={styles.rowMain}>
                <Text style={styles.rowTitle}>{item.serial_number}</Text>
                <Text style={styles.rowSub}>{item.item_type_name ?? '-'}</Text>
                {item.asset_tag ? <Text style={styles.rowSub}>{item.asset_tag}</Text> : null}
              </View>
              <Badge label={item.status} color={itemStatusColor(item.status)} />
            </View>
          )}
          ListEmptyComponent={
            <EmptyState message={emptyMessage} onRetry={() => void onRefresh()} retryLabel={t('retry')} />
          }
        />
      )}

      {canCreate ? (
        <Pressable style={styles.fab} onPress={openCreate}>
          <Text style={styles.fabText}>+</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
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
  tabActive: {
    borderBottomColor: colors.primary,
  },
  tabText: {
    fontSize: 13,
    color: colors.muted,
    fontWeight: '600',
  },
  tabTextActive: {
    color: colors.primary,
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
  chevron: {
    fontSize: 22,
    color: colors.muted,
    marginLeft: spacing.sm,
    fontWeight: '300',
  },
  amount: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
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
