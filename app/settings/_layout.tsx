import { Stack } from 'expo-router';
import { Colors } from '../../constants/theme';

export default function SettingsLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: '#F5F5F5' },
        headerTintColor: Colors.light.tint,
        headerTitleStyle: { fontWeight: 'bold' },
        headerShadowVisible: false,
      }}
    >
      <Stack.Screen name="ip-settings" options={{ title: 'IP / API Settings' }} />
      <Stack.Screen name="inventory-settings" options={{ title: 'Inventory Settings' }} />
      <Stack.Screen name="about" options={{ title: 'About' }} />
    </Stack>
  );
}
