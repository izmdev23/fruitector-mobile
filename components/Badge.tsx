import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

interface BadgeProps {
  label: string;
  type: 'NEW STOCK' | 'NEXT' | 'PRIORITY SELL' | 'SOLD' | 'OLD STOCK' | 'RIPE' | 'UNRIPE' | 'HEALTHY' | 'DEFECT';
  small?: boolean;
}

export function Badge({ label, type, small }: BadgeProps) {
  let bgColor = '#4CAF50'; // Default Green for NEW STOCK / UNRIPE

  if (type === 'NEXT' || type === 'RIPE') {
    bgColor = '#FFC107'; // Yellow
  } else if (type === 'PRIORITY SELL' || type === 'DEFECT') {
    bgColor = '#F44336'; // Red
  } else if (type === 'SOLD') {
    bgColor = '#9E9E9E'; // Grey
  } else if (type === 'OLD STOCK') {
    bgColor = '#FF5722'; // Deep Orange
  } else if (type === 'HEALTHY') {
    bgColor = '#2196F3'; // Blue
  } else if (type === 'UNRIPE') {
    bgColor = '#4CAF50'; // Green
  }

  return (
    <View style={[
      styles.container, 
      { backgroundColor: bgColor },
      small && { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 8 }
    ]}>
      <Text style={[styles.text, small && { fontSize: 10 }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  text: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: 'bold',
  },
});
