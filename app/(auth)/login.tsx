import { Ionicons } from '@expo/vector-icons';
import { BottomSheetBackdrop, BottomSheetModal, BottomSheetView } from '@gorhom/bottom-sheet';
import * as LocalAuthentication from 'expo-local-authentication';
import { useRouter } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { apiClient, getApiBaseUrl } from '../../api/client';
import { Button } from '../../components/Button';
import { Colors } from '../../constants/theme';
import { useBottomSheetBackHandler } from '../../hooks/useBottomSheetBackHandler';
import { useCustomAlert } from '../../providers/CustomAlertProvider';
import { TokenResponse } from '../../types/api';

export default function LoginScreen() {
  const { showAlert } = useCustomAlert();
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const bottomSheetModalRef = useRef<BottomSheetModal>(null);
  const snapPoints = useMemo(() => ['50%', '80%'], []);

  // Settings fields
  const [method, setMethod] = useState<'http' | 'https'>('http');
  const [ipAddress, setIpAddress] = useState('');
  const [port, setPort] = useState('');
  const [isBottomSheetOpen, setIsBottomSheetOpen] = useState(false);

  useBottomSheetBackHandler(bottomSheetModalRef, isBottomSheetOpen, setIsBottomSheetOpen);

  useEffect(() => {
    getApiBaseUrl().then(url => {
      // Basic parse of url e.g. http://192.168.1.18:5200/api
      try {
        const u = new URL(url.replace('/api', ''));
        setMethod(u.protocol.replace(':', '') as 'http' | 'https');
        setIpAddress(u.hostname);
        setPort(u.port);
      } catch (e) {
        setIpAddress('192.168.1.18');
        setPort('5200');
      }
    });
  }, []);

  const handleSaveSettings = async () => {
    if (!ipAddress) {
      showAlert('Error', 'IP address cannot be empty');
      return;
    }
    const p = port ? `:${port}` : '';
    const newApiUrl = `${method}://${ipAddress}${p}/api`;

    await SecureStore.setItemAsync('api_base_url', newApiUrl);
    bottomSheetModalRef.current?.dismiss();
    showAlert('Success', `API URL updated successfully to ${newApiUrl}`);
  };

  const renderBackdrop = useCallback(
    (props: any) => <BottomSheetBackdrop {...props} disappearsOnIndex={-1} appearsOnIndex={0} />,
    []
  );

  const handleLogin = async () => {
    if (!username || !password) {
      showAlert('Error', 'Please enter both username and password');
      return;
    }

    setLoading(true);
    try {
      const response = await apiClient<TokenResponse>('/v1/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
        skipAuth: true,
      });

      if (response.status === 200 && response.data) {
        await SecureStore.setItemAsync('access_token', response.data.access_token || '');
        await SecureStore.setItemAsync('refresh_token', response.data.refresh_token || '');
        router.replace('/(tabs)');
      } else {
        showAlert('Login Failed', response.errorMessage || 'Invalid credentials');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleBiometricAuth = async () => {
    const hasHardware = await LocalAuthentication.hasHardwareAsync();
    const isEnrolled = await LocalAuthentication.isEnrolledAsync();

    if (hasHardware && isEnrolled) {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Authenticate to login',
      });

      if (result.success) {
        const token = await SecureStore.getItemAsync('access_token');
        if (token) {
          router.replace('/(tabs)');
        } else {
          showAlert('Notice', 'No previous session found. Please login with password first.');
        }
      }
    }
  };

  return (
    <View style={styles.container}>
      <Pressable style={styles.settingsIcon} onPress={() => bottomSheetModalRef.current?.present()}>
        <Ionicons name="settings-outline" size={28} color={Colors.light.tint} />
      </Pressable>

      <Text style={styles.title}>Fruitector</Text>

      <BottomSheetModal
        ref={bottomSheetModalRef}
        index={0}
        snapPoints={snapPoints}
        backdropComponent={renderBackdrop}
        onChange={(index) => setIsBottomSheetOpen(index >= 0)}
      >
        <BottomSheetView style={styles.bottomSheetContent}>
          <Text style={styles.modalTitle}>API Settings</Text>

          <View style={styles.settingRow}>
            <Text style={styles.settingLabel}>Use HTTPS</Text>
            <Switch
              value={method === 'https'}
              onValueChange={(val) => setMethod(val ? 'https' : 'http')}
              trackColor={{ true: Colors.light.tint }}
            />
          </View>

          <TextInput
            style={styles.input}
            placeholder="IP Address or Domain"
            placeholderTextColor="#999"
            value={ipAddress}
            onChangeText={setIpAddress}
            autoCapitalize="none"
          />

          <TextInput
            style={styles.input}
            placeholder="Port (e.g. 5200)"
            placeholderTextColor="#999"
            value={port}
            onChangeText={setPort}
            keyboardType="numeric"
          />

          <View style={styles.modalButtons}>
            <Button style={[styles.modalButton]} color="#999" onPress={() => bottomSheetModalRef.current?.dismiss()} title="Cancel" />
            <Button style={[styles.modalButton]} onPress={handleSaveSettings} title="Save" />
          </View>
        </BottomSheetView>
      </BottomSheetModal>

      <View style={styles.inputContainer}>
        <TextInput
          style={styles.input}
          placeholder="Username"
          placeholderTextColor="#999"
          value={username}
          onChangeText={setUsername}
          autoCapitalize="none"
        />
        <TextInput
          style={styles.input}
          placeholder="Password"
          placeholderTextColor="#999"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
        />
      </View>

      <Button onPress={handleLogin} disabled={loading} title={loading ? 'Logging in...' : 'Login'} />


      <View style={styles.links}>
        <TouchableOpacity onPress={() => router.push('/(auth)/register')}>
          <Text style={styles.linkText}>Create Account</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => router.push('/(auth)/forgot-password')}>
          <Text style={styles.linkText}>Forgot Password?</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 24,
    justifyContent: 'center',
    backgroundColor: Colors.light.background,
  },
  settingsIcon: {
    position: 'absolute',
    top: 60,
    right: 24,
    zIndex: 10,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: Colors.light.tint,
    textAlign: 'center',
    marginBottom: 48,
  },
  inputContainer: {
    marginBottom: 24,
  },
  input: {
    backgroundColor: '#F5F5F5',
    padding: 16,
    borderRadius: 16,
    marginBottom: 16,
    fontSize: 16,
    color: '#000',
  },
  bioButton: {
    marginTop: 16,
  },
  links: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 16,
  },
  linkText: {
    color: Colors.light.tint,
    fontWeight: '500',
  },
  bottomSheetContent: {
    padding: 24,
    backgroundColor: '#fff',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  settingLabel: {
    fontSize: 16,
    fontWeight: '500',
  },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  modalButton: {
    flex: 1,
    marginHorizontal: 4,
    marginBottom: 0,
  },
});
