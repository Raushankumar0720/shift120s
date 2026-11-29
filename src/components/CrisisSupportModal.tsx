// src/components/CrisisSupportModal.tsx
import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Linking,
  Platform,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { CRISIS_HELPLINES, HelplineItem } from '@/constants/crisisHelplines';
import { useTheme } from '@/theme/ThemeContext';

interface CrisisSupportModalProps {
  visible: boolean;
  onClose: () => void;
  isTriggeredByGuard?: boolean;
}

export const CrisisSupportModal: React.FC<CrisisSupportModalProps> = ({
  visible,
  onClose,
  isTriggeredByGuard = false,
}) => {
  const [selectedCountryFilter, setSelectedCountryFilter] = useState<string>('ALL');
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();

  const handleCall = async (phone: string, orgName: string) => {
    const url = `tel:${phone}`;
    const supported = await Linking.canOpenURL(url).catch(() => false);
    if (supported) {
      await Linking.openURL(url);
    } else {
      Alert.alert(
        'Call Helpline',
        `Please dial ${phone} directly on your device to reach ${orgName}. It is free and available 24/7.`
      );
    }
  };

  const handleText = async (textNumber: string, keyword?: string) => {
    const separator = Platform.OS === 'ios' ? '&' : '?';
    const body = keyword ? `${separator}body=${encodeURIComponent(keyword)}` : '';
    const url = `sms:${textNumber}${body}`;
    const supported = await Linking.canOpenURL(url).catch(() => false);
    if (supported) {
      await Linking.openURL(url);
    } else {
      Alert.alert(
        'Text Helpline',
        `Send an SMS with "${keyword || 'HELLO'}" to ${textNumber} on your device.`
      );
    }
  };

  const handleOpenWeb = async (url: string) => {
    if (!/^https:\/\//i.test(url)) {
      Alert.alert('Invalid Link', 'Only secure HTTPS support links can be opened.');
      return;
    }
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert('Unable to open link', `Please visit ${url} in your web browser.`);
    }
  };

  const filteredHelplines =
    selectedCountryFilter === 'ALL'
      ? CRISIS_HELPLINES
      : CRISIS_HELPLINES.filter((h) =>
          h.countryCode.includes(selectedCountryFilter) || h.countryCode === 'GLOBAL'
        );

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <View style={[styles.overlay, { backgroundColor: theme.overlay }]}>
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
              paddingBottom: Math.max(insets.bottom, 28) + 16,
            },
          ]}
        >
          {/* Header */}
          <View style={styles.header}>
            <View style={[styles.statusPill, { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder }]}>
              <Text style={[styles.statusPillText, { color: theme.accent }]}>24/7 Free & Confidential Support</Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={[styles.closeButton, { backgroundColor: theme.surfaceSoft }]}
              accessibilityLabel="Close crisis support"
            >
              <Text style={[styles.closeButtonText, { color: theme.textSecondary }]}>✕</Text>
            </TouchableOpacity>
          </View>

          {/* Compassionate Message */}
          <View style={styles.messageBox}>
            <Text style={[styles.title, { color: theme.textPrimary }]}>
              {isTriggeredByGuard
                ? 'Productivity can wait. You matter.'
                : 'Need someone to talk to?'}
            </Text>
            <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
              {isTriggeredByGuard
                ? "It feels like you're carrying something really heavy right now. You don't have to navigate this alone. Free, confidential support from compassionate humans is available immediately."
                : 'Free, confidential, 24/7 crisis counselors and psychological support services provided by certified government health departments and verified global helplines.'}
            </Text>
          </View>

          {/* Quick Region Selector */}
          <View style={styles.filterRow}>
            {['ALL', 'US/CA', 'IN', 'UK', 'AU'].map((code) => {
              const isActive = selectedCountryFilter === code;
              return (
                <TouchableOpacity
                  key={code}
                  style={[
                    styles.filterChip,
                    { backgroundColor: theme.surfaceSoft, borderColor: theme.border },
                    isActive && { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder },
                  ]}
                  onPress={() => setSelectedCountryFilter(code)}
                >
                  <Text
                    style={[
                      styles.filterChipText,
                      { color: theme.textMuted },
                      isActive && { color: theme.accent },
                    ]}
                  >
                    {code === 'ALL' ? 'Worldwide' : code}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Helplines List */}
          <ScrollView
            style={styles.list}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          >
            {filteredHelplines.map((item) => (
              <View
                key={item.id}
                style={[styles.card, { backgroundColor: theme.surfaceSoft, borderColor: theme.border }]}
              >
                <View style={styles.cardHeader}>
                  <Text style={[styles.countryLabel, { color: theme.textSecondary }]}>{item.country}</Text>
                  <View style={[styles.badgePill, { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder }]}>
                    <Text style={[styles.badgePillText, { color: theme.accent }]}>{item.badge}</Text>
                  </View>
                </View>

                <Text style={[styles.orgName, { color: theme.textPrimary }]}>{item.organization}</Text>
                <Text style={[styles.authority, { color: theme.textMuted }]}>{item.authority}</Text>
                <Text style={[styles.description, { color: theme.textSecondary }]}>{item.description}</Text>

                <View style={styles.metaRow}>
                  <View style={styles.iconInlineRow}>
                    <Ionicons name="time-outline" size={12} color={theme.textMuted} />
                    <Text style={[styles.hours, { color: theme.textMuted }]}>{item.availableHours}</Text>
                  </View>
                  <View style={styles.iconInlineRow}>
                    <Ionicons name="checkmark-outline" size={12} color={theme.accent} />
                    <Text style={[styles.cost, { color: theme.accent }]}>{item.cost}</Text>
                  </View>
                </View>

                {/* Actions */}
                <View style={styles.actionRow}>
                  {item.phoneNumber && (
                    <TouchableOpacity
                      style={[styles.callButton, { backgroundColor: theme.accent }]}
                      onPress={() => handleCall(item.phoneNumber!, item.organization)}
                    >
                      <View style={styles.iconInlineRow}>
                        <Ionicons name="call-outline" size={14} color={theme.accentText} />
                        <Text style={[styles.callButtonText, { color: theme.accentText }]}>
                          Call {item.phoneNumber}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  )}

                  {item.textNumber && (
                    <TouchableOpacity
                      style={[styles.textButton, { backgroundColor: theme.secondarySoft, borderColor: theme.secondaryBorder }]}
                      onPress={() => handleText(item.textNumber!, item.textKeyword)}
                    >
                      <View style={styles.iconInlineRow}>
                        <Ionicons name="chatbubble-outline" size={14} color={theme.secondaryAccent} />
                        <Text style={[styles.textButtonText, { color: theme.secondaryAccent }]}>
                          Text {item.textNumber}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  )}

                  <TouchableOpacity
                    style={[styles.webButton, { backgroundColor: theme.surface, borderColor: theme.border }]}
                    onPress={() => handleOpenWeb(item.websiteUrl)}
                  >
                    <View style={styles.iconInlineRow}>
                      <Ionicons name="globe-outline" size={14} color={theme.textSecondary} />
                      <Text style={[styles.webButtonText, { color: theme.textSecondary }]}>Visit site</Text>
                    </View>
                  </TouchableOpacity>
                </View>
              </View>
            ))}

            <View style={[styles.footerNote, { backgroundColor: theme.surfaceSoft, borderColor: theme.border }]}>
              <Text style={[styles.footerNoteText, { color: theme.textMuted }]}>
                Shift is not an emergency medical service. If you or someone you know is in
                immediate physical danger, please contact your local emergency services (911,
                999, 112) right away.
              </Text>
            </View>
          </ScrollView>

          {/* Bottom dismiss */}
          <TouchableOpacity style={[styles.returnButton, { backgroundColor: theme.accent }]} onPress={onClose}>
            <Text style={[styles.returnButtonText, { color: theme.accentText }]}>Return to Shift</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(4, 5, 8, 0.85)',
    justifyContent: 'flex-end',
  },
  iconInlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  sheet: {
    backgroundColor: '#0F1117',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 18,
    paddingHorizontal: 20,
    paddingBottom: 32,
    maxHeight: '88%',
    borderWidth: 1,
    borderColor: '#1F2937',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  statusPill: {
    backgroundColor: 'rgba(45, 212, 191, 0.12)',
    borderColor: 'rgba(45, 212, 191, 0.35)',
    borderWidth: 1,
    paddingVertical: 4,
    paddingHorizontal: 12,
    borderRadius: 16,
  },
  statusPillText: {
    color: '#2DD4BF',
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#1E2330',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeButtonText: {
    color: '#9CA3AF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  messageBox: {
    marginBottom: 16,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#F9FAFB',
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 14,
    color: '#9CA3AF',
    lineHeight: 20,
  },
  filterRow: {
    flexDirection: 'row',
    marginBottom: 14,
    gap: 8,
  },
  filterChip: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
    backgroundColor: '#171B26',
    borderWidth: 1,
    borderColor: '#262D3D',
  },
  filterChipActive: {
    backgroundColor: '#2DD4BF',
    borderColor: '#2DD4BF',
  },
  filterChipText: {
    color: '#9CA3AF',
    fontSize: 12,
    fontWeight: '600',
  },
  filterChipTextActive: {
    color: '#08090C',
  },
  list: {
    maxHeight: 440,
  },
  listContent: {
    paddingBottom: 16,
  },
  card: {
    backgroundColor: '#141824',
    borderRadius: 14,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#20283A',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  countryLabel: {
    color: '#818CF8',
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  badgePill: {
    backgroundColor: 'rgba(99, 102, 241, 0.15)',
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: 10,
  },
  badgePillText: {
    color: '#A5B4FC',
    fontSize: 11,
    fontWeight: '600',
  },
  orgName: {
    color: '#F9FAFB',
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 2,
  },
  authority: {
    color: '#9CA3AF',
    fontSize: 12,
    marginBottom: 8,
  },
  description: {
    color: '#D1D5DB',
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 10,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  hours: {
    color: '#9CA3AF',
    fontSize: 12,
  },
  cost: {
    color: '#34D399',
    fontSize: 12,
    fontWeight: '600',
  },
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  callButton: {
    backgroundColor: '#2DD4BF',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
  },
  callButtonText: {
    color: '#08090C',
    fontSize: 13,
    fontWeight: '700',
  },
  textButton: {
    backgroundColor: '#374151',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
  },
  textButtonText: {
    color: '#F9FAFB',
    fontSize: 13,
    fontWeight: '600',
  },
  webButton: {
    backgroundColor: '#1E2330',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#2F384C',
  },
  webButtonText: {
    color: '#CBD5E1',
    fontSize: 13,
  },
  footerNote: {
    padding: 12,
    backgroundColor: '#12151E',
    borderRadius: 10,
    marginTop: 6,
    borderWidth: 1,
    borderColor: '#1D2433',
  },
  footerNoteText: {
    color: '#6B7280',
    fontSize: 11,
    lineHeight: 16,
    textAlign: 'center',
  },
  returnButton: {
    marginTop: 10,
    backgroundColor: '#1B202E',
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#2A3347',
  },
  returnButtonText: {
    color: '#9CA3AF',
    fontSize: 14,
    fontWeight: '600',
  },
});
