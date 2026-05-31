import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { apiClient } from '../../api/client';
import { Button } from '../../components/Button';
import { Colors } from '../../constants/theme';
import { useCustomAlert } from '../../providers/CustomAlertProvider';

export default function ForgotPasswordScreen() {
  const { showAlert } = useCustomAlert();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);

  const handleReset = async () => {
    if (!email) {
      showAlert('Required', 'Please enter your email address');
      return;
    }

    setLoading(true);
    try {
      const response = await apiClient<any>('/v1/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
        skipAuth: true,
      });

      if (response.status >= 200 && response.status < 300) {
        showAlert('Success', 'If that email exists, a reset link will be sent to it shortly.');
        router.back();
      } else {
        showAlert('Error', response.errorMessage || 'Failed to request password reset');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Reset Password</Text>
      <Text style={styles.subtitle}>Enter the email associated with your account.</Text>

      <TextInput
        style={styles.input}
        placeholder="Email Address"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
      />

      <Button onPress={handleReset} disabled={loading} title={loading ? 'Sending...' : 'Send Reset Link'} />

      <Pressable style={styles.link} onPress={() => router.back()}>
        <Text style={styles.linkText}>Back to Login</Text>
      </Pressable>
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
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: Colors.light.tint,
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    marginBottom: 32,
  },
  input: {
    backgroundColor: '#F5F5F5',
    padding: 16,
    borderRadius: 16,
    marginBottom: 24,
    fontSize: 16,
  },
  link: {
    marginTop: 24,
    alignItems: 'center',
  },
  linkText: {
    color: Colors.light.tint,
    fontWeight: '500',
  },
});
