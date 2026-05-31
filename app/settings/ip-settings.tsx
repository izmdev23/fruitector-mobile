import { useRouter } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import React, { useEffect, useState } from 'react';
import {
    KeyboardAvoidingView, Platform,
    ScrollView,
    StyleSheet, Switch,
    Text, TextInput,
    View,
} from 'react-native';
import { getApiBaseUrl } from '../../api/client';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Environment } from '../../constants/environment';
import { Colors } from '../../constants/theme';
import { useCustomAlert } from '../../providers/CustomAlertProvider';

export default function IpSettingsScreen() {
  const { showAlert } = useCustomAlert();
  const router = useRouter();
  const [method, setMethod] = useState<'http' | 'https'>('http');
  const [ipAddress, setIpAddress] = useState('');
  const [port, setPort] = useState('');
  const [currentUrl, setCurrentUrl] = useState('');

  useEffect(() => {
    getApiBaseUrl().then(url => {
      setCurrentUrl(url);
      try {
        const u = new URL(url.replace('/api', ''));
        setMethod(u.protocol.replace(':', '') as 'http' | 'https');
        setIpAddress(u.hostname);
        setPort(u.port);
      } catch {
        setIpAddress(Environment.API_URL);
        setPort(Environment.API_PORT);
      }
    });
  }, []);

  const handleSave = async () => {
    if (!ipAddress) {
      showAlert('Error', 'IP address cannot be empty');
      return;
    }
    const p = port ? `:${port}` : '';
    const newApiUrl = `${method}://${ipAddress}${p}/api`;
    await SecureStore.setItemAsync('api_base_url', newApiUrl);
    showAlert('Success', `API URL updated to:\n${newApiUrl}`, [
      { text: 'OK', onPress: () => router.back() },
    ]);
  };

  const handleReset = async () => {
    await SecureStore.deleteItemAsync('api_base_url');
    const defaultUrl = process.env.EXPO_PUBLIC_API_URL || `http://${Environment.API_URL}:${Environment.API_PORT}/api`;
    showAlert('Reset', `API URL reset to default:\n${defaultUrl}`, [
      { text: 'OK', onPress: () => router.back() },
    ]);
  };

  const previewUrl = `${method}://${ipAddress}${port ? `:${port}` : ''}/api`;

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: '#F5F5F5' }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.container}>
        <Card style={styles.card}>
          <Text style={styles.sectionLabel}>Active URL (from SecureStore)</Text>
          <Text style={styles.currentUrl}>{currentUrl}</Text>
        </Card>

        <Card style={styles.card}>
          <Text style={styles.sectionLabel}>Protocol</Text>
          <View style={styles.row}>
            <Text style={styles.label}>Use HTTPS</Text>
            <Switch
              value={method === 'https'}
              onValueChange={(val) => setMethod(val ? 'https' : 'http')}
              trackColor={{ true: Colors.light.tint, false: '#ccc' }}
              thumbColor="#fff"
            />
          </View>
        </Card>

        <Card style={styles.card}>
          <Text style={styles.sectionLabel}>Server Address</Text>
          <TextInput
            style={styles.input}
            placeholder="IP Address or Domain (e.g. 192.168.1.18)"
            value={ipAddress}
            onChangeText={setIpAddress}
            autoCapitalize="none"
            keyboardType="url"
          />
          <TextInput
            style={styles.input}
            placeholder="Port (e.g. 5200)"
            value={port}
            onChangeText={setPort}
            keyboardType="numeric"
          />
          <Text style={styles.preview}>Preview: {previewUrl}</Text>
        </Card>

        <Button onPress={handleSave} title="Save Settings" />
        <Button
          variant="outline"
          onPress={handleReset}
          title="Reset to .env Default"
          style={{ marginTop: 12 }}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 24,
    paddingBottom: 48,
  },
  card: {
    marginBottom: 16,
    padding: 20,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#999',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 12,
  },
  currentUrl: {
    fontSize: 14,
    color: Colors.light.text,
    fontFamily: 'monospace',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    fontSize: 16,
    color: Colors.light.text,
  },
  input: {
    backgroundColor: '#F5F5F5',
    padding: 14,
    borderRadius: 12,
    marginBottom: 12,
    fontSize: 15,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  preview: {
    fontSize: 13,
    color: '#888',
    fontFamily: 'monospace',
    marginTop: 4,
  },
});
