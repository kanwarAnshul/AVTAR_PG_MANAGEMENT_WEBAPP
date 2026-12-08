import React from 'react';
import { Modal, View, StyleSheet, TouchableOpacity, ScrollView, Pressable } from 'react-native';
import Text from './AppText';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, Typography, Spacing, BorderRadius } from '../../constants/theme';

const themeBorder = '#1E293B';

export type SidebarItem = {
  key: string;
  label: string;
  icon: string;
  onPress: () => void;
  active?: boolean;
  badge?: number;
};

interface Props {
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  items: SidebarItem[];
  footer?: React.ReactNode;
}

export const PortalSidebar: React.FC<Props> = ({ visible, onClose, title, subtitle, items, footer }) => {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <SafeAreaView style={[styles.drawer, { backgroundColor: Colors.sidebar, borderRightColor: themeBorder }]}>
          <View style={[styles.header, { borderBottomColor: themeBorder }]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{title}</Text>
              {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={{ fontSize: 20, color: '#94A3B8' }}>✕</Text>
            </TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={styles.list}>
            {items.map((item) => (
              <TouchableOpacity
                key={item.key}
                style={[
                  styles.item,
                  { backgroundColor: item.active ? Colors.sidebarActive : 'transparent' },
                ]}
                onPress={() => {
                  onClose();
                  item.onPress();
                }}
              >
                <Text style={styles.itemIcon}>{item.icon}</Text>
                <Text style={[styles.itemLabel, { color: item.active ? '#FFFFFF' : '#CBD5E1' }]}>
                  {item.label}
                </Text>
                {item.badge ? (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{item.badge > 99 ? '99+' : item.badge}</Text>
                  </View>
                ) : null}
              </TouchableOpacity>
            ))}
          </ScrollView>
          {footer ? <View style={[styles.footer, { borderTopColor: themeBorder }]}>{footer}</View> : null}
        </SafeAreaView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: { flex: 1, flexDirection: 'row', backgroundColor: 'rgba(0,0,0,0.35)' },
  backdrop: { flex: 1 },
  drawer: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 300, maxWidth: '86%', borderRightWidth: 1 },
  header: { padding: Spacing.base, borderBottomWidth: 1, flexDirection: 'row', alignItems: 'flex-start' },
  title: { fontFamily: Typography.fontFamily.bold, fontSize: Typography.size.lg, color: '#F8FAFC' },
  subtitle: { fontFamily: Typography.fontFamily.regular, fontSize: Typography.size.xs, marginTop: 2, color: '#94A3B8' },
  closeBtn: { padding: Spacing.xs },
  list: { padding: Spacing.sm },
  item: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: Spacing.md, borderRadius: BorderRadius.lg, marginBottom: 2 },
  itemIcon: { fontSize: 18, width: 28 },
  itemLabel: { flex: 1, fontFamily: Typography.fontFamily.medium, fontSize: Typography.size.sm },
  badge: { backgroundColor: Colors.error, minWidth: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
  badgeText: { color: '#FFF', fontSize: 10, fontFamily: Typography.fontFamily.bold },
  footer: { padding: Spacing.base, borderTopWidth: 1 },
});
