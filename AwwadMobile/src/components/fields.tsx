import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Picker } from '@react-native-picker/picker';
import type { Client } from '../types';
import { colors, radius, spacing } from '../theme';
import { useT } from '../lib/i18n';

export function SelectField<T extends string | number>({
  label,
  value,
  options,
  onChange,
  error,
  placeholder,
  style,
}: {
  label?: string;
  value: T | null;
  options: Array<{ label: string; value: T }>;
  onChange: (value: T) => void;
  error?: string | null;
  placeholder?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.field, style]}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={[styles.pickerWrap, error ? styles.inputError : null]}>
        <Picker
          selectedValue={value === null ? undefined : value}
          onValueChange={itemValue => onChange(itemValue as T)}
          style={styles.picker}
          dropdownIconColor={colors.muted}
        >
          {value === null ? <Picker.Item label={placeholder ?? '--'} value={undefined} enabled={false} /> : null}
          {options.map(option => (
            <Picker.Item key={String(option.value)} label={option.label} value={option.value} />
          ))}
        </Picker>
      </View>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}

export function DateField({
  label,
  value,
  onChange,
  error,
  style,
}: {
  label?: string;
  value: Date;
  onChange: (date: Date) => void;
  error?: string | null;
  style?: StyleProp<ViewStyle>;
}) {
  const [show, setShow] = useState(false);
  const display = `${String(value.getDate()).padStart(2, '0')}/${String(value.getMonth() + 1).padStart(2, '0')}/${value.getFullYear()}`;

  return (
    <View style={[styles.field, style]}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <Pressable onPress={() => setShow(true)} style={[styles.dateButton, error ? styles.inputError : null]}>
        <Text style={styles.dateText}>{display}</Text>
      </Pressable>
      {show ? (
        <DateTimePicker
          value={value}
          mode="date"
          display="default"
          onChange={(_event, selected) => {
            setShow(false);
            if (selected) {
              onChange(selected);
            }
          }}
        />
      ) : null}
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}

export function ClientSearchField({
  label,
  value,
  clients,
  onChange,
  error,
  placeholder,
  style,
}: {
  label?: string;
  value: number | null;
  clients: Client[];
  onChange: (clientId: number) => void;
  error?: string | null;
  placeholder?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const selected = useMemo(
    () => clients.find(c => c.id === value) ?? null,
    [clients, value],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(c => {
      const name = (c.name ?? '').toLowerCase();
      const phone = (c.phone ?? '').toLowerCase();
      const alt = (c.alt_phone ?? '').toLowerCase();
      return name.includes(q) || phone.includes(q) || alt.includes(q);
    });
  }, [clients, query]);

  const selectClient = (client: Client) => {
    onChange(client.id);
    setQuery('');
    setOpen(false);
  };

  return (
    <View style={[styles.field, style]}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <Pressable
        onPress={() => setOpen(true)}
        style={[styles.searchButton, error ? styles.inputError : null]}
      >
        <Text style={selected ? styles.searchButtonText : styles.searchPlaceholder}>
          {selected ? `${selected.name} — ${selected.phone}` : placeholder ?? t('selectClient')}
        </Text>
      </Pressable>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      <Modal
        visible={open}
        animationType="slide"
        onRequestClose={() => setOpen(false)}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{t('selectClient')}</Text>
            <Pressable onPress={() => { setQuery(''); setOpen(false); }}>
              <Text style={styles.closeText}>{t('cancel')}</Text>
            </Pressable>
          </View>
          <TextInput
            style={styles.searchInput}
            placeholder={t('searchClient')}
            placeholderTextColor={colors.muted}
            value={query}
            onChangeText={setQuery}
            autoFocus
            autoCorrect={false}
            returnKeyType="done"
          />
          <FlatList
            data={filtered}
            keyExtractor={item => String(item.id)}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              <Text style={styles.emptyText}>{t('noResults')}</Text>
            }
            renderItem={({ item }) => (
              <Pressable
                onPress={() => selectClient(item)}
                style={({ pressed }) => [
                  styles.clientItem,
                  pressed ? styles.clientItemPressed : null,
                  item.id === value ? styles.clientItemSelected : null,
                ]}
              >
                <Text style={styles.clientName}>{item.name}</Text>
                <Text style={styles.clientPhone}>{item.phone}</Text>
              </Pressable>
            )}
          />
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    marginBottom: spacing.md,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text,
    marginBottom: spacing.xs,
  },
  pickerWrap: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    backgroundColor: colors.white,
    overflow: 'hidden',
  },
  picker: {
    color: colors.text,
    height: 52,
  },
  inputError: {
    borderColor: colors.danger,
  },
  dateButton: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    backgroundColor: colors.white,
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
    minHeight: 46,
  },
  dateText: {
    fontSize: 15,
    color: colors.text,
  },
  errorText: {
    color: colors.danger,
    fontSize: 12,
    marginTop: spacing.xs,
  },
  searchButton: {
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.white,
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
    minHeight: 48,
  },
  searchButtonText: {
    fontSize: 15,
    color: colors.text,
  },
  searchPlaceholder: {
    fontSize: 15,
    color: colors.muted,
  },
  modalContainer: {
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
  closeText: {
    fontSize: 15,
    color: colors.primary,
    fontWeight: '600',
  },
  searchInput: {
    marginHorizontal: spacing.lg,
    marginBottom: spacing.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.white,
    paddingHorizontal: spacing.md,
    height: 48,
    fontSize: 15,
    color: colors.text,
  },
  clientItem: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  clientItemPressed: {
    backgroundColor: colors.primarySoft,
  },
  clientItemSelected: {
    backgroundColor: colors.primarySoft,
  },
  clientName: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text,
  },
  clientPhone: {
    fontSize: 13,
    color: colors.muted,
    marginTop: 2,
  },
  emptyText: {
    textAlign: 'center',
    color: colors.muted,
    padding: spacing.lg,
    fontSize: 14,
  },
});
