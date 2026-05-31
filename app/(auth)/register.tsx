import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput } from 'react-native';
import { apiClient } from '../../api/client';
import { Button } from '../../components/Button';
import { Colors } from '../../constants/theme';
import { useCustomAlert } from '../../providers/CustomAlertProvider';

export default function RegisterScreen() {
  const { showAlert } = useCustomAlert();
  const router = useRouter();
  const [form, setForm] = useState({
    username: '',
    email: '',
    first_name: '',
    last_name: '',
    password: '',
    confirm_password: '',
  });
  const [loading, setLoading] = useState(false);

  const handleRegister = async () => {
    if (!form.username || !form.email || !form.password) {
      showAlert('Required', 'Please fill out all required fields');
      return;
    }

    if (form.password.length < 8) {
      showAlert('Invalid Password', 'Password must be at least 8 characters long');
      return;
    }

    if (form.password !== form.confirm_password) {
      showAlert('Mismatch', 'Passwords do not match');
      return;
    }

    setLoading(true);
    try {
      const response = await apiClient<any>('/v1/auth/register', {
        method: 'POST',
        body: JSON.stringify(form),
        skipAuth: true,
      });

      if (response.status >= 200 && response.status < 300) {
        showAlert('Success', 'Account created! Please log in.');
        router.replace('/(auth)/login');
      } else {
        showAlert('Registration Failed', response.errorMessage || 'Unknown error occurred');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={{ flex: 1 }}
    >
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>Create Account</Text>

        <TextInput
          style={styles.input}
          placeholder="Username *"
          placeholderTextColor="#999"
          value={form.username}
          onChangeText={(txt) => setForm({ ...form, username: txt })}
          autoCapitalize="none"
        />
        <TextInput
          style={styles.input}
          placeholder="Email *"
          placeholderTextColor="#999"
          value={form.email}
          onChangeText={(txt) => setForm({ ...form, email: txt })}
          autoCapitalize="none"
          keyboardType="email-address"
        />
        <TextInput
          style={styles.input}
          placeholder="First Name"
          placeholderTextColor="#999"
          value={form.first_name}
          onChangeText={(txt) => setForm({ ...form, first_name: txt })}
        />
        <TextInput
          style={styles.input}
          placeholder="Last Name"
          placeholderTextColor="#999"
          value={form.last_name}
          onChangeText={(txt) => setForm({ ...form, last_name: txt })}
        />
        <TextInput
          style={styles.input}
          placeholder="Password (min 8 chars) *"
          placeholderTextColor="#999"
          value={form.password}
          onChangeText={(txt) => setForm({ ...form, password: txt })}
          secureTextEntry
        />
        <TextInput
          style={styles.input}
          placeholder="Confirm Password *"
          placeholderTextColor="#999"
          value={form.confirm_password}
          onChangeText={(txt) => setForm({ ...form, confirm_password: txt })}
          secureTextEntry
        />

        <Button onPress={handleRegister} disabled={loading} title={loading ? 'Creating...' : 'Sign Up'} style={{ marginTop: 8 }} />

        <Pressable style={styles.link} onPress={() => router.back()}>
          <Text style={styles.linkText}>Already have an account? Log in</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    padding: 24,
    justifyContent: 'center',
    backgroundColor: Colors.light.background,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: Colors.light.tint,
    marginBottom: 32,
    textAlign: 'center',
  },
  input: {
    backgroundColor: '#F5F5F5',
    padding: 16,
    borderRadius: 16,
    marginBottom: 16,
    fontSize: 16,
    color: '#000',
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
