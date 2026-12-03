// src/components/RoundClockPicker.tsx
import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { REMINDER_PRESET_LABELS, ReminderPreset } from '@/services/reminderService';
import { useTheme } from '@/theme/ThemeContext';

const DIAL_SIZE = 216;
const RADIUS = 80;
const ITEM_SIZE = 36;
const CENTER = DIAL_SIZE / 2;

const HOURS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const MINUTES_5 = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

interface RoundClockPickerProps {
  initialHour24: number;
  initialMinute: number;
  onSave: (hour24: number, minute: number) => void;
}

export const RoundClockPicker: React.FC<RoundClockPickerProps> = ({
  initialHour24,
  initialMinute,
  onSave,
}) => {
  const { theme } = useTheme();
  const [mode, setMode] = useState<'hour' | 'minute'>('hour');
  const [hour12, setHour12] = useState<number>(
    initialHour24 % 12 === 0 ? 12 : initialHour24 % 12
  );
  const [minute, setMinute] = useState<number>(initialMinute);
  const [amPm, setAmPm] = useState<'AM' | 'PM'>(initialHour24 >= 12 ? 'PM' : 'AM');

  const safeHaptic = () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {}
  };

  const activeAngleDeg =
    mode === 'hour' ? (hour12 % 12) * 30 : (minute % 60) * 6;

  const handleSelectDial = (val: number) => {
    safeHaptic();
    if (mode === 'hour') {
      setHour12(val);
      setMode('minute');
    } else {
      setMinute(val);
    }
  };

  const handleConfirm = () => {
    safeHaptic();
    let h24 = hour12 % 12;
    if (amPm === 'PM') h24 += 12;
    onSave(h24, minute);
  };

  const dialValues = mode === 'hour' ? HOURS : MINUTES_5;

  return (
    <View style={[styles.container, { backgroundColor: theme.bg, borderColor: theme.border }]}>
      {/* Quick Presets */}
      <View style={styles.presetRow}>
        {(['9:30', '14:00', '19:00'] as ReminderPreset[]).map((p) => {
          const info = REMINDER_PRESET_LABELS[p];
          return (
            <TouchableOpacity
              key={p}
              style={[styles.presetChip, { backgroundColor: theme.surface, borderColor: theme.border }]}
              onPress={() => {
                safeHaptic();
                setAmPm(info.hour >= 12 ? 'PM' : 'AM');
                setHour12(info.hour % 12 === 0 ? 12 : info.hour % 12);
                setMinute(info.minute);
              }}
            >
              <Text style={[styles.presetText, { color: theme.textSecondary }]}>{info.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Digital Header (Tap Hour / Minute to switch dial) */}
      <View style={styles.digitalRow}>
        <TouchableOpacity
          style={[
            styles.timeBox,
            { backgroundColor: theme.surface, borderColor: theme.border },
            mode === 'hour' && { backgroundColor: theme.accentSoft, borderColor: theme.accent },
          ]}
          onPress={() => setMode('hour')}
        >
          <Text style={[styles.timeDigits, { color: mode === 'hour' ? theme.accent : theme.textPrimary }]}>
            {String(hour12).padStart(2, '0')}
          </Text>
        </TouchableOpacity>

        <Text style={[styles.colon, { color: theme.textMuted }]}>:</Text>

        <TouchableOpacity
          style={[
            styles.timeBox,
            { backgroundColor: theme.surface, borderColor: theme.border },
            mode === 'minute' && { backgroundColor: theme.accentSoft, borderColor: theme.accent },
          ]}
          onPress={() => setMode('minute')}
        >
          <Text style={[styles.timeDigits, { color: mode === 'minute' ? theme.accent : theme.textPrimary }]}>
            {String(minute).padStart(2, '0')}
          </Text>
        </TouchableOpacity>

        <View style={styles.amPmCol}>
          {(['AM', 'PM'] as const).map((period) => {
            const active = amPm === period;
            return (
              <TouchableOpacity
                key={period}
                style={[
                  styles.amPmPill,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                  active && { backgroundColor: theme.accentSoft, borderColor: theme.accent },
                ]}
                onPress={() => {
                  safeHaptic();
                  setAmPm(period);
                }}
              >
                <Text style={[styles.amPmText, { color: active ? theme.accent : theme.textMuted }]}>
                  {period}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Round Clock Dial */}
      <View style={[styles.dialFace, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        {/* Rotating Clock Hand */}
        <View
          pointerEvents="none"
          style={[
            styles.handPivot,
            { transform: [{ rotate: `${activeAngleDeg}deg` }] },
          ]}
        >
          <View style={[styles.handArm, { backgroundColor: theme.accent }]} />
        </View>

        {/* Center Dot */}
        <View pointerEvents="none" style={[styles.centerDot, { backgroundColor: theme.accent }]} />

        {/* 12 Dial Numbers */}
        {dialValues.map((val, idx) => {
          const angleRad = ((idx * 30 - 90) * Math.PI) / 180;
          const left = CENTER + RADIUS * Math.cos(angleRad) - ITEM_SIZE / 2;
          const top = CENTER + RADIUS * Math.sin(angleRad) - ITEM_SIZE / 2;
          const isSelected = mode === 'hour' ? val === hour12 : val === minute;

          return (
            <TouchableOpacity
              key={val}
              style={[
                styles.dialItem,
                { left, top },
                isSelected && { backgroundColor: theme.accent },
              ]}
              onPress={() => handleSelectDial(val)}
            >
              <Text
                style={[
                  styles.dialItemText,
                  { color: isSelected ? theme.accentText : theme.textPrimary },
                ]}
              >
                {mode === 'minute' ? String(val).padStart(2, '0') : val}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Fine 1-Minute Adjust */}
      {mode === 'minute' && (
        <View style={styles.fineRow}>
          <TouchableOpacity
            style={[styles.fineBtn, { backgroundColor: theme.surface, borderColor: theme.border }]}
            onPress={() => {
              safeHaptic();
              setMinute((m) => (m === 0 ? 59 : m - 1));
            }}
          >
            <Ionicons name="remove" size={14} color={theme.textPrimary} />
            <Text style={[styles.fineBtnText, { color: theme.textSecondary }]}>1m</Text>
          </TouchableOpacity>
          <Text style={[styles.fineHint, { color: theme.textMuted }]}>Exact minute</Text>
          <TouchableOpacity
            style={[styles.fineBtn, { backgroundColor: theme.surface, borderColor: theme.border }]}
            onPress={() => {
              safeHaptic();
              setMinute((m) => (m + 1) % 60);
            }}
          >
            <Ionicons name="add" size={14} color={theme.textPrimary} />
            <Text style={[styles.fineBtnText, { color: theme.textSecondary }]}>1m</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Save Button */}
      <TouchableOpacity
        style={[styles.saveBtn, { backgroundColor: theme.accent }]}
        onPress={handleConfirm}
      >
        <Text style={[styles.saveBtnText, { color: theme.accentText }]}>
          Set daily ping for {String(hour12).padStart(2, '0')}:{String(minute).padStart(2, '0')} {amPm}
        </Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginTop: 10,
    marginBottom: 4,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
  },
  presetRow: {
    width: '100%',
    flexDirection: 'row',
    gap: 6,
    marginBottom: 12,
  },
  presetChip: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
  },
  presetText: {
    fontSize: 11,
    fontWeight: '600',
  },
  digitalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginBottom: 12,
  },
  timeBox: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  timeDigits: {
    fontSize: 22,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  colon: {
    fontSize: 22,
    fontWeight: '700',
  },
  amPmCol: {
    gap: 4,
    marginLeft: 6,
  },
  amPmPill: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
  },
  amPmText: {
    fontSize: 11,
    fontWeight: '700',
  },
  dialFace: {
    width: DIAL_SIZE,
    height: DIAL_SIZE,
    borderRadius: DIAL_SIZE / 2,
    borderWidth: 1,
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  handPivot: {
    position: 'absolute',
    width: 2,
    height: RADIUS * 2,
    justifyContent: 'flex-start',
    alignItems: 'center',
  },
  handArm: {
    width: 2.5,
    height: RADIUS,
    borderRadius: 2,
  },
  centerDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    zIndex: 2,
  },
  dialItem: {
    position: 'absolute',
    width: ITEM_SIZE,
    height: ITEM_SIZE,
    borderRadius: ITEM_SIZE / 2,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 3,
  },
  dialItemText: {
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  fineRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    paddingHorizontal: 8,
  },
  fineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    borderWidth: 1,
  },
  fineBtnText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  fineHint: {
    fontSize: 11,
  },
  saveBtn: {
    width: '100%',
    height: 40,
    borderRadius: 11,
    justifyContent: 'center',
    alignItems: 'center',
  },
  saveBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
