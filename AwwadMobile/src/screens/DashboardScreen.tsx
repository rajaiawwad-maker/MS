import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { api, firstErrorMessage } from '../lib/api';
import { formatDate, formatMoney, fromApiDate, toApiDate, todayApiDate } from '../lib/formatters';
import { useT } from '../lib/i18n';
import { useStore } from '../lib/store';
import { bookingStatusColor, colors, radius, spacing } from '../theme';
import type { Booking, DashboardStats } from '../types';
import { Badge, SegmentedField } from '../components/ui';
import type { RootStackParamList } from '../navigation/types';

type Nav = NativeStackNavigationProp<RootStackParamList>;

const MONTHS: Record<string, string[]> = {
  en: [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ],
  ar: [
    'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
    'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر',
  ],
};

const MONTHS_SHORT: Record<string, string[]> = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  ar: [
    'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
    'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر',
  ],
};

const WEEKDAYS: Record<string, string[]> = {
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  ar: ['أحد', 'إثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'],
};

export default function DashboardScreen() {
  const t = useT();
  const lang = useStore(state => state.lang);
  const navigation = useNavigation<Nav>();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [period, setPeriod] = useState<'month' | 'year' | 'pick'>('month');
  const [pickedMonth, setPickedMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerYear, setPickerYear] = useState(() => new Date().getFullYear());

  const [monthCursor, setMonthCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDay, setSelectedDay] = useState<string | null>(todayApiDate());
  const [schedule, setSchedule] = useState<Booking[]>([]);
  const [scheduleLoading, setScheduleLoading] = useState(true);
  const [scheduleError, setScheduleError] = useState<string | null>(null);

  const monthStart = useMemo(
    () => new Date(monthCursor.getFullYear(), monthCursor.getMonth(), 1),
    [monthCursor],
  );
  const monthEnd = useMemo(
    () => new Date(monthCursor.getFullYear(), monthCursor.getMonth() + 1, 0),
    [monthCursor],
  );

  const periodRange = useMemo(() => {
    const now = new Date();
    if (period === 'year') {
      return { from: new Date(now.getFullYear(), 0, 1), to: now };
    }
    if (period === 'pick') {
      return {
        from: new Date(pickedMonth.getFullYear(), pickedMonth.getMonth(), 1),
        to: new Date(pickedMonth.getFullYear(), pickedMonth.getMonth() + 1, 0),
      };
    }
    return { from: new Date(now.getFullYear(), now.getMonth(), 1), to: now };
  }, [period, pickedMonth]);

  const load = useCallback(async () => {
    try {
      setError(null);
      const data = await api.get<DashboardStats>('/dashboard/stats', {
        date_from: toApiDate(periodRange.from),
        date_to: toApiDate(periodRange.to),
      });
      setStats(data);
    } catch (err) {
      setError(firstErrorMessage(err));
    }
  }, [periodRange]);

  const loadSchedule = useCallback(async (from: Date, to: Date) => {
    setScheduleLoading(true);
    try {
      setScheduleError(null);
      const result = await api.getList<Booking>('/bookings', {
        active_from: toApiDate(from),
        active_to: toApiDate(to),
        per_page: 100,
      });
      setSchedule(result.data.filter(booking => booking.status !== 'Canceled'));
    } catch (err) {
      setScheduleError(firstErrorMessage(err));
      setSchedule([]);
    } finally {
      setScheduleLoading(false);
    }
  }, []);

  useEffect(() => {
    void load().finally(() => setLoading(false));
  }, [load]);

  useEffect(() => {
    void loadSchedule(monthStart, monthEnd);
  }, [loadSchedule, monthStart, monthEnd]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([load(), loadSchedule(monthStart, monthEnd)]);
    setRefreshing(false);
  }, [load, loadSchedule, monthStart, monthEnd]);

  const changeMonth = (delta: number) => {
    setMonthCursor(prev => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));
    setSelectedDay(null);
  };

  const openPicker = () => {
    setPickerYear(pickedMonth.getFullYear());
    setPickerOpen(true);
  };

  const chooseMonth = (index: number) => {
    setPickedMonth(new Date(pickerYear, index, 1));
    setPickerOpen(false);
  };

  const goToday = () => {
    const now = new Date();
    setMonthCursor(new Date(now.getFullYear(), now.getMonth(), 1));
    setSelectedDay(todayApiDate());
  };

  const grid = useMemo(() => {
    const y = monthStart.getFullYear();
    const m = monthStart.getMonth();
    const leading = monthStart.getDay();
    const daysInMonth = monthEnd.getDate();
    const cells: Array<number | null> = [];
    for (let i = 0; i < leading; i += 1) {
      cells.push(null);
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      cells.push(d);
    }
    while (cells.length % 7 !== 0) {
      cells.push(null);
    }
    return { y, m, cells };
  }, [monthStart, monthEnd]);

  const byDay = useMemo(() => {
    const map: Record<string, Booking[]> = {};
    const firstKey = toApiDate(monthStart);
    const lastKey = toApiDate(monthEnd);
    schedule.forEach(booking => {
      const startKey = booking.date_from.slice(0, 10);
      const endKey = booking.date_to.slice(0, 10);
      const from = startKey < firstKey ? firstKey : startKey;
      const to = endKey > lastKey ? lastKey : endKey;
      if (from > to) {
        return;
      }
      const cursor = fromApiDate(from);
      const last = fromApiDate(to);
      while (cursor.getTime() <= last.getTime()) {
        const key = toApiDate(cursor);
        if (!map[key]) {
          map[key] = [];
        }
        map[key].push(booking);
        cursor.setDate(cursor.getDate() + 1);
      }
    });
    return map;
  }, [schedule, monthStart, monthEnd]);

  const todayKey = todayApiDate();
  const selectedBookings = selectedDay ? byDay[selectedDay] ?? [] : [];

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
    <>
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <SegmentedField
          value={period}
          options={[
            { label: t('chooseMonth'), value: 'pick' },
            { label: t('thisMonth'), value: 'month' },
            { label: t('thisYear'), value: 'year' },
          ]}
          onChange={value => {
            setPeriod(value);
            if (value === 'pick') {
              openPicker();
            }
          }}
        />
        {period === 'pick' ? (
          <Pressable style={styles.monthSummary} onPress={openPicker}>
            <Text style={styles.monthSummaryText}>
              {MONTHS[lang][pickedMonth.getMonth()]} {pickedMonth.getFullYear()}
            </Text>
            <Ionicons name="chevron-down" size={16} color={colors.muted} />
          </Pressable>
        ) : null}
        <Text style={styles.rangeCaption}>
          {formatDate(toApiDate(periodRange.from))} → {formatDate(toApiDate(periodRange.to))}
        </Text>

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

        <Text style={styles.section}>{t('schedule')}</Text>
        <View style={styles.calendarCard}>
          <View style={styles.calendarHeader}>
            <Pressable style={styles.calNav} onPress={() => changeMonth(-1)} hitSlop={8}>
              <Text style={styles.calNavText}>‹</Text>
            </Pressable>
            <Pressable style={styles.calTitleWrap} onPress={goToday}>
              <Text style={styles.calTitle}>
                {MONTHS[lang][monthStart.getMonth()]} {monthStart.getFullYear()}
              </Text>
            </Pressable>
            <Pressable style={styles.calNav} onPress={() => changeMonth(1)} hitSlop={8}>
              <Text style={styles.calNavText}>›</Text>
            </Pressable>
          </View>

          <View style={styles.weekRow}>
            {WEEKDAYS[lang].map(day => (
              <Text key={day} style={styles.weekDay}>
                {day}
              </Text>
            ))}
          </View>

          {scheduleLoading ? (
            <ActivityIndicator color={colors.primary} style={styles.scheduleLoading} />
          ) : (
            <View style={styles.grid}>
              {grid.cells.map((day, index) => {
                if (day === null) {
                  return <View key={`blank-${index}`} style={styles.dayCell} />;
                }
                const key = toApiDate(new Date(grid.y, grid.m, day));
                const count = byDay[key]?.length ?? 0;
                const isSelected = key === selectedDay;
                const isToday = key === todayKey;
                return (
                  <Pressable key={key} style={styles.dayCell} onPress={() => setSelectedDay(key)}>
                    <View style={[styles.dayInner, isSelected && styles.daySelected]}>
                      <Text
                        style={[
                          styles.dayNumber,
                          isToday && !isSelected && styles.dayNumberToday,
                          isSelected && styles.dayNumberSelected,
                        ]}
                      >
                        {day}
                      </Text>
                      {count > 0 ? (
                        <View style={[styles.dayCount, isSelected && styles.dayCountSelected]}>
                          <Text style={styles.dayCountText}>{count}</Text>
                        </View>
                      ) : null}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>

        {selectedDay ? (
          <>
            <Text style={styles.selectedDateLabel}>{formatDate(selectedDay)}</Text>
            {scheduleError ? (
              <Text style={styles.muted}>{scheduleError}</Text>
            ) : selectedBookings.length === 0 ? (
              <Text style={styles.muted}>{t('noSchedule')}</Text>
            ) : (
              selectedBookings.map(booking => (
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
                    {booking.location ? (
                      <Text style={styles.rowSub}>{booking.location}</Text>
                    ) : null}
                  </View>
                  <Badge label={booking.status} color={bookingStatusColor(booking.status)} />
                </Pressable>
              ))
            )}
          </>
        ) : (
          <Text style={styles.muted}>{t('tapDateHint')}</Text>
        )}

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

      <Modal
        visible={pickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setPickerOpen(false)}
      >
        <Pressable style={styles.pickerBackdrop} onPress={() => setPickerOpen(false)}>
          <Pressable style={styles.pickerCard} onPress={() => {}}>
            <View style={styles.pickerHeader}>
              <Text style={styles.pickerTitle}>{t('chooseMonth')}</Text>
              <Pressable onPress={() => setPickerOpen(false)}>
                <Text style={styles.pickerClose}>{t('cancel')}</Text>
              </Pressable>
            </View>
            <View style={styles.pickerYearRow}>
              <Text style={styles.pickerYear}>{pickerYear}</Text>
              <View style={styles.pickerYearBtns}>
                <Pressable
                  style={styles.pickerYearBtn}
                  onPress={() => setPickerYear(y => y + 1)}
                >
                  <Ionicons name="chevron-up" size={20} color={colors.text} />
                </Pressable>
                <Pressable
                  style={styles.pickerYearBtn}
                  onPress={() => setPickerYear(y => y - 1)}
                >
                  <Ionicons name="chevron-down" size={20} color={colors.text} />
                </Pressable>
              </View>
            </View>
            <View style={styles.pickerGrid}>
              {MONTHS_SHORT[lang].map((name, index) => {
                const active =
                  pickerYear === pickedMonth.getFullYear() && index === pickedMonth.getMonth();
                return (
                  <Pressable
                    key={name}
                    style={[styles.pickerMonth, active ? styles.pickerMonthActive : null]}
                    onPress={() => chooseMonth(index)}
                  >
                    <Text
                      style={[
                        styles.pickerMonthText,
                        active ? styles.pickerMonthTextActive : null,
                      ]}
                    >
                      {name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xl * 2,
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
  rangeCaption: {
    fontSize: 12,
    color: colors.muted,
    marginTop: spacing.xs,
    marginBottom: spacing.md,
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
  monthSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginTop: spacing.sm,
  },
  monthSummaryText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
  },
  pickerBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  pickerCard: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  pickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pickerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  pickerClose: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.muted,
  },
  pickerYearRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.md,
    marginBottom: spacing.sm,
  },
  pickerYear: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
  },
  pickerYearBtns: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  pickerYearBtn: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  pickerGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: spacing.sm,
  },
  pickerMonth: {
    width: '25%',
    paddingVertical: spacing.md,
    alignItems: 'center',
    borderRadius: radius.sm,
  },
  pickerMonthActive: {
    backgroundColor: colors.primary,
  },
  pickerMonthText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
  },
  pickerMonthTextActive: {
    color: colors.white,
  },
  calendarCard: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  calendarHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  calNav: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  calNavText: {
    fontSize: 22,
    lineHeight: 24,
    color: colors.primary,
    fontWeight: '700',
  },
  calTitleWrap: {
    flex: 1,
    alignItems: 'center',
  },
  calTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  weekRow: {
    flexDirection: 'row',
  },
  weekDay: {
    width: `${100 / 7}%`,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '600',
    color: colors.muted,
    marginBottom: spacing.xs,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: `${100 / 7}%`,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayInner: {
    width: 38,
    height: 42,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  daySelected: {
    backgroundColor: colors.primary,
  },
  dayNumber: {
    fontSize: 14,
    color: colors.text,
  },
  dayNumberToday: {
    color: colors.primary,
    fontWeight: '800',
  },
  dayNumberSelected: {
    color: colors.white,
    fontWeight: '700',
  },
  dayCount: {
    marginTop: 1,
    minWidth: 16,
    height: 16,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  dayCountSelected: {
    backgroundColor: colors.white,
  },
  dayCountText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.primary,
  },
  selectedDateLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
    marginTop: spacing.md,
    marginBottom: spacing.xs,
  },
  scheduleLoading: {
    paddingVertical: spacing.lg,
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
