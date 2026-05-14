import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, View } from 'react-native';
import { useCustomAlert } from '../../providers/CustomAlertProvider';
import { apiClient } from '../../api/client';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Colors } from '../../constants/theme';

export default function InventorySettingsScreen() {
  const { showAlert } = useCustomAlert();
  const [threshold, setThreshold] = useState<string>('10');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const router = useRouter();

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const response = await apiClient<any>('/v1/auth/me', { method: 'GET' });
      if (response.status === 200) {
        setThreshold(response.data.low_stock_threshold?.toString() || '10');
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    const val = parseInt(threshold, 10);
    if (isNaN(val) || val < 1) {
      showAlert('Invalid Input', 'Please enter a valid positive number.');
      return;
    }

    setSaving(true);
    try {
      const response = await apiClient<any>('/v1/auth/me/settings', {
        method: 'PUT',
        body: JSON.stringify({ low_stock_threshold: val })
      });
      if (response.status === 200) {
        showAlert('Success', 'Inventory settings updated.');
        router.back();
      } else {
        showAlert('Error', response.errorMessage || 'Failed to update settings');
      }
    } catch (e) {
      console.error(e);
      showAlert('Error', 'An unexpected error occurred.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color={Colors.light.tint} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <Card style={styles.settingsCard}>
          <View style={styles.settingRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.settingLabel}>Low Stock Threshold</Text>
              <Text style={styles.settingHint}>Alert when batch quantity falls below this value</Text>
            </View>
            <TextInput
              style={styles.thresholdInput}
              value={threshold}
              onChangeText={setThreshold}
              keyboardType="numeric"
              maxLength={4}
              selectTextOnFocus={true}
            />
          </View>
        </Card>


        <View style={{ marginTop: 32 }}>
          <Button
            title="Save Settings"
            onPress={handleSave}
            disabled={saving}
          >
            {saving && <ActivityIndicator color="#FFF" style={{ marginRight: 8 }} />}
          </Button>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
    paddingTop: 60,
  },
  center: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 24,
  },
  backButton: {
    width: 44,
    height: 44,
    padding: 0,
    marginRight: 8,
  },
  pageTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: Colors.light.text,
  },
  content: {
    paddingHorizontal: 24,
  },
  description: {
    fontSize: 14,
    color: '#666',
    marginBottom: 24,
    lineHeight: 20,
  },
  settingsCard: {
    padding: 20,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  settingLabel: {
    fontSize: 16,
    fontWeight: 'bold',
    color: Colors.light.text,
  },
  settingHint: {
    fontSize: 12,
    color: '#888',
    marginTop: 2,
    paddingRight: 16,
  },
  thresholdInput: {
    width: 80,
    height: 50,
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 12,
    textAlign: 'center',
    fontSize: 18,
    fontWeight: 'bold',
    color: Colors.light.tint,
  },
});
