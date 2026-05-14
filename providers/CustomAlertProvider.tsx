import React, { createContext, useContext, useState, ReactNode } from 'react';
import { Modal, View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Colors, colors as ThemeColors } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { Icons } from '@/constants/icons';

interface AlertButton {
  text: string;
  onPress?: () => void;
  style?: 'default' | 'cancel' | 'destructive';
}

interface AlertOptions {
  title: string;
  message: string;
  buttons?: AlertButton[];
  type?: 'success' | 'error' | 'info' | 'warning';
}

interface CustomAlertContextType {
  showAlert: (title: string, message: string, buttons?: AlertButton[], type?: AlertOptions['type']) => void;
}

const CustomAlertContext = createContext<CustomAlertContextType | undefined>(undefined);

export const CustomAlertProvider = ({ children }: { children: ReactNode }) => {
  const [visible, setVisible] = useState(false);
  const [config, setConfig] = useState<AlertOptions | null>(null);

  const showAlert = (title: string, message: string, buttons?: AlertButton[], type?: AlertOptions['type']) => {
    setConfig({ title, message, buttons, type });
    setVisible(true);
  };

  const hideAlert = () => setVisible(false);

  const getIcon = () => {
    const type = config?.type || 'info';
    if (type === 'success') return { name: Icons.success, color: ThemeColors.green500 };
    if (type === 'error') return { name: Icons.alert, color: ThemeColors.red500 };
    if (type === 'warning') return { name: Icons.alert, color: '#FFA000' };
    return { name: Icons.alert, color: Colors.light.tint };
  };

  const icon = getIcon();

  return (
    <CustomAlertContext.Provider value={{ showAlert }}>
      {children}
      <Modal visible={visible} transparent animationType="fade" onRequestClose={hideAlert}>
        <View style={styles.overlay}>
          <View style={styles.container}>
            <View style={styles.iconWrapper}>
              <Ionicons name={icon.name as any} size={32} color={icon.color} />
            </View>
            <Text style={styles.title}>{config?.title}</Text>
            <Text style={styles.message}>{config?.message}</Text>
            <View style={styles.buttonContainer}>
              {config?.buttons && config.buttons.length > 0 ? (
                config.buttons.map((btn, idx) => (
                  <TouchableOpacity
                    key={idx}
                    style={[
                      styles.button, 
                      btn.style === 'cancel' && styles.cancelButton,
                      btn.style === 'destructive' && styles.destructiveButton
                    ]}
                    onPress={() => {
                      hideAlert();
                      if (btn.onPress) btn.onPress();
                    }}
                  >
                    <Text style={[
                      styles.buttonText, 
                      btn.style === 'cancel' && styles.cancelText,
                      btn.style === 'destructive' && styles.destructiveText
                    ]}>
                      {btn.text}
                    </Text>
                  </TouchableOpacity>
                ))
              ) : (
                <TouchableOpacity style={styles.button} onPress={hideAlert}>
                  <Text style={styles.buttonText}>OK</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </View>
      </Modal>
    </CustomAlertContext.Provider>
  );
};

export const useCustomAlert = () => {
  const context = useContext(CustomAlertContext);
  if (!context) {
    throw new Error('useCustomAlert must be used within a CustomAlertProvider');
  }
  return context;
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  container: {
    backgroundColor: '#FFF',
    borderRadius: 20,
    padding: 24,
    width: '100%',
    maxWidth: 340,
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    alignItems: 'center',
  },
  iconWrapper: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#F5F5F5',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 8,
    textAlign: 'center',
  },
  message: {
    fontSize: 15,
    color: '#666',
    lineHeight: 22,
    marginBottom: 24,
    textAlign: 'center',
  },
  buttonContainer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    flexWrap: 'wrap',
    gap: 8,
  },
  button: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
    backgroundColor: Colors.light.tint,
    minWidth: 80,
    alignItems: 'center',
  },
  buttonText: {
    color: '#FFF',
    fontWeight: 'bold',
    fontSize: 14,
  },
  cancelButton: {
    backgroundColor: '#F5F5F5',
  },
  cancelText: {
    color: '#666',
  },
  destructiveButton: {
    backgroundColor: ThemeColors.red500,
  },
  destructiveText: {
    color: '#FFF',
  },
});
