import React from 'react';
import { Alert, ScrollView, StyleSheet, Text } from 'react-native';
import { Card } from '../../components/Card';
import { Colors } from '../../constants/theme';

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
            The FruiTector System is a digital solution designed to help fruit sellers, particularly those handling Carabao mangoes, assess product quality and manage inventory efficiently by using technology to analyze fruit characteristics for accurate quality and ripeness classification, while simultaneously tracking stock levels, organizing fruits based on quality grades, and providing real-time data insights that reduce waste, improve consistency, and support better business decisions.
        </Text>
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
