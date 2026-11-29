import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Picker } from '@react-native-picker/picker';
import { colors, radius, spacing } from '../theme';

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
});
