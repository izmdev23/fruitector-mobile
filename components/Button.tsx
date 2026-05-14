import React from 'react';
import { Pressable, PressableProps, StyleSheet, Text, TextStyle, ViewStyle } from 'react-native';
import { Colors } from '../constants/theme';

interface ButtonProps extends PressableProps {
  title?: string;
  children?: React.ReactNode;
  style?: ViewStyle | ViewStyle[];
  textStyle?: TextStyle | TextStyle[];
  variant?: 'primary' | 'outline' | 'ghost';
  color?: string;
}

export function Button({ title, children, style, textStyle, variant = 'primary', color, ...rest }: ButtonProps) {
  const baseColor = color || Colors.light.tint;

  let bgStyle: ViewStyle = {};
  let txtStyle: TextStyle = {};

  if (variant === 'primary') {
    bgStyle = { backgroundColor: baseColor };
    txtStyle = { color: '#FFF' };
  } else if (variant === 'outline') {
    bgStyle = { backgroundColor: 'transparent', borderWidth: 1, borderColor: baseColor };
    txtStyle = { color: baseColor };
  } else {
    bgStyle = { backgroundColor: 'transparent' };
    txtStyle = { color: baseColor };
  }

  return (
    <Pressable
      style={({ pressed }) => [
        styles.base,
        bgStyle,
        style,
        pressed && variant !== 'primary' && { opacity: 0.7 },
      ]}
      android_ripple={{ color: 'rgba(0, 0, 0, 0.4)', borderless: false, foreground: true }}
      {...rest}
    >
      {children ? children : <Text style={[styles.text, txtStyle, textStyle]}>{title}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    padding: 16,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  text: {
    fontSize: 16,
    fontWeight: 'bold',
  },
});
