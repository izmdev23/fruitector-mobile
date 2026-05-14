import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useCustomAlert } from '../../providers/CustomAlertProvider';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../../components/Button';
import { Icons } from '../../constants/icons';
import { Colors } from '../../constants/theme';

interface SettingsItemProps {
  icon: string;
  label: string;
  sublabel?: string;
  onPress: () => void;
  destructive?: boolean;
}

function SettingsItem({ icon, label, sublabel, onPress, destructive }: SettingsItemProps) {
  const color = destructive ? '#D32F2F' : Colors.light.text;
  return (
    <Button variant="ghost" style={styles.item} onPress={onPress}>
      <View style={[styles.iconBox, { backgroundColor: destructive ? '#FFEBEE' : '#EEF4FF' }]}>
        <Ionicons name={icon as any} size={22} color={destructive ? '#D32F2F' : Colors.light.tint} />
      </View>
      <View style={styles.itemText}>
        <Text style={[styles.itemLabel, { color }]}>{label}</Text>
        {sublabel ? <Text style={styles.itemSublabel}>{sublabel}</Text> : null}
      </View>
      {!destructive && (
        <Ionicons name={Icons.chevronRight as any} size={20} color="#CCC" />
      )}
    </Button>
  );
}

export default function SettingsScreen() {
  const { showAlert } = useCustomAlert();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const handleLogout = () => {
    showAlert('Logout', 'Are you sure you want to logout?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Logout',
        style: 'destructive',
        onPress: async () => {
          await SecureStore.deleteItemAsync('access_token');
          await SecureStore.deleteItemAsync('refresh_token');
          router.replace('/(auth)/login');
        },
      },
    ]);
  };

  return (
    <ScrollView style={[styles.container, { paddingTop: insets.top }]}>
      <Text style={styles.pageTitle}>Settings</Text>

      <Text style={styles.sectionHeader}>Configuration</Text>
      <View style={styles.group}>
        <SettingsItem
          icon={Icons.server as string}
          label="IP / API Settings"
          sublabel="Configure the backend server address"
          onPress={() => router.push('/settings/ip-settings')}
        />
        <SettingsItem
          icon="list-outline"
          label="Inventory Settings"
          sublabel="Alert thresholds and stock parameters"
          onPress={() => router.push('/settings/inventory-settings')}
        />
      </View>

      <Text style={styles.sectionHeader}>Info</Text>
      <View style={styles.group}>
        <SettingsItem
          icon={Icons.about as string}
          label="About"
          sublabel="Version 1.0.0"
          onPress={() => router.push('/settings/about')}
        />
      </View>

      <Text style={styles.sectionHeader}>Account</Text>
      <View style={styles.group}>
        <SettingsItem
          icon={Icons.logout as string}
          label="Logout"
          onPress={handleLogout}
          destructive
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
    paddingTop: 0,
  },
  pageTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: Colors.light.text,
    paddingHorizontal: 24,
    marginVertical: 16,
  },
  sectionHeader: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#999',
    textTransform: 'uppercase',
    letterSpacing: 1,
    paddingHorizontal: 24,
    marginBottom: 8,
    marginTop: 8,
  },
  group: {
    backgroundColor: '#FFF',
    marginHorizontal: 16,
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 16,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 14,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemText: {
    flex: 1,
  },
  itemLabel: {
    fontSize: 16,
    fontWeight: '500',
  },
  itemSublabel: {
    fontSize: 13,
    color: '#888',
    marginTop: 2,
  },
});
