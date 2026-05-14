import React from 'react';
import { View, Text, StyleSheet, ScrollView, Alert } from 'react-native';
import { Colors } from '../../constants/theme';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';

export default function AboutScreen() {
  const handleSupport = () => {
    Alert.alert('Support', 'Contacting support... (This would open an email client or form)');
  };

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.header}>MangoCLS</Text>
      <Text style={styles.version}>Version 1.0.0</Text>

      <Card style={styles.card}>
        <Text style={styles.sectionTitle}>About the App</Text>
        <Text style={styles.text}>
          MangoCLS is an AI-powered mango classification and inventory management system. 
          It streamlines the process of scanning mangoes for ripeness and health, and keeps track 
          of inventory with FIFO insights and profit analysis.
        </Text>
      </Card>

      <Card style={styles.card}>
        <Text style={styles.sectionTitle}>Need Help?</Text>
        <Text style={styles.text}>
          If you encounter any issues or have questions about how to use the scanning feature, 
          please reach out to our support team.
        </Text>
        <Button onPress={handleSupport} title="Contact Support" />
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
    padding: 16,
  },
  header: {
    fontSize: 28,
    fontWeight: 'bold',
    color: Colors.light.tint,
    textAlign: 'center',
    marginTop: 32,
  },
  version: {
    textAlign: 'center',
    color: '#666',
    marginBottom: 32,
  },
  card: {
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: Colors.light.text,
    marginBottom: 8,
  },
  text: {
    fontSize: 16,
    color: '#444',
    lineHeight: 24,
    marginBottom: 16,
  },
});
