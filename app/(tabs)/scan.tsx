import { Ionicons } from '@expo/vector-icons';
import { BottomSheetBackdrop, BottomSheetModal, BottomSheetScrollView } from '@gorhom/bottom-sheet';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { useCustomAlert } from '../../providers/CustomAlertProvider';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { apiClient } from '../../api/client';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Colors } from '../../constants/theme';
import { formatLocalDateTime } from '../../utils/date';
import { useBottomSheetBackHandler } from '../../hooks/useBottomSheetBackHandler';

export default function ScanScreen() {
  const { showAlert } = useCustomAlert();
  const insets = useSafeAreaInsets();
  const [sessions, setSessions] = useState<any[]>([]);
  const [session, setSession] = useState<any>(null); // This acts as the selected session for the BottomSheet
  const [inventoryName, setInventoryName] = useState('');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState({ ripe: 0, unripe: 0, healthy: 0, defect: 0 });
  const router = useRouter();

  const [isBottomSheetOpen, setIsBottomSheetOpen] = useState(false);

  const bottomSheetModalRef = useRef<BottomSheetModal>(null);
  const snapPoints = useMemo(() => ['50%', '75%'], []);
  // Persist the session ID across navigation so we can re-fetch on return
  const activeSessionIdRef = useRef<string | null>(null);

  useBottomSheetBackHandler(bottomSheetModalRef, isBottomSheetOpen, setIsBottomSheetOpen);

  useFocusEffect(
    React.useCallback(() => {
      let isActive = true;
      let interval: NodeJS.Timeout;

      const fetchSessions = async () => {
        const response = await apiClient<any>('/v1/scan-session', { method: 'GET' });
        if (isActive && response.status === 200 && response.data) {
          setSessions(response.data);
        }
      };

      const fetchLiveResults = async () => {
        if (!session?.id) return;
        const response = await apiClient<any>(`/v1/scan-session/${session.id}`, { method: 'GET' });
        if (isActive && response.status === 200 && response.data) {
          setResults({
            ripe: response.data.ripe_count || 0,
            unripe: response.data.unripe_count || 0,
            healthy: response.data.healthy_count || 0,
            defect: response.data.defect_count || 0,
          });
          setSession(response.data);
        }
      };

      fetchSessions();

      // Re-fetch and re-open sheet if returning from live-scan
      const returningSessionId = activeSessionIdRef.current;
      if (returningSessionId) {
        activeSessionIdRef.current = null; // clear immediately (sync)
        (async () => {
          const res = await apiClient<any>(`/v1/scan-session/${returningSessionId}`, { method: 'GET' });
          if (isActive && res.status === 200 && res.data) {
            const updated = res.data;
            setSession(updated);
            setResults({
              ripe: updated.ripe_count || 0,
              unripe: updated.unripe_count || 0,
              healthy: updated.healthy_count || 0,
              defect: updated.defect_count || 0,
            });
            bottomSheetModalRef.current?.present();
          }
        })();
      } else if (session?.id) {
        fetchLiveResults();
        if (session.status === 'active') {
          interval = setInterval(fetchLiveResults, 3000);
        }
      } else {
        interval = setInterval(fetchSessions, 5000);
      }

      return () => {
        isActive = false;
        if (interval) clearInterval(interval);
      };
    }, [session?.id, session?.status])
  );

  const handleCreateSession = async () => {
    if (!inventoryName) {
      showAlert('Required', 'Please enter an inventory name');
      return;
    }
    setLoading(true);
    const response = await apiClient<any>('/v1/scan-session', {
      method: 'POST',
      body: JSON.stringify({ inventory_name: inventoryName }),
    });
    setLoading(false);

    if (response.status >= 200 && response.status < 300 && response.data) {
      setInventoryName('');
      setSessions([response.data, ...sessions]);
      openSessionDetails(response.data);
    } else {
      showAlert('Error', response.errorMessage || 'Failed to create session');
    }
  };

  const handleEnterSession = async () => {
    if (!session) return;
    setLoading(true);
    const response = await apiClient<any>(`/v1/scan-session/${session.id}/enter`, { method: 'PATCH' });
    setLoading(false);

    if (response.status >= 200 && response.status < 300) {
      setSession({ ...session, status: 'active' });
      activeSessionIdRef.current = session.id;
      bottomSheetModalRef.current?.dismiss();
      router.push({ pathname: '/scan/live-scan', params: { sessionId: session.id } });
    } else {
      showAlert('Error', 'Failed to enter session');
    }
  };

  const handleEndSession = async () => {
    if (!session) return;
    setLoading(true);
    const response = await apiClient<any>(`/v1/scan-session/${session.id}/end`, { method: 'PATCH' });
    setLoading(false);

    if (response.status >= 200 && response.status < 300) {
      setSession({ ...session, status: 'ended' });
    }
  };

  const handleMoveToInventory = async () => {
    if (!session) return;
    setLoading(true);
    const response = await apiClient<any>(`/v1/scan-session/${session.id}/move`, { method: 'POST' });
    setLoading(false);

    if (response.status >= 200 && response.status < 300) {
      showAlert('Success', 'Moved results to inventory!');
      bottomSheetModalRef.current?.dismiss();
      setSession(null);
      // Fetch fresh sessions list
      const freshSessions = await apiClient<any>('/v1/scan-session', { method: 'GET' });
      if (freshSessions.status === 200 && freshSessions.data) setSessions(freshSessions.data);
    }
  };

  const handleDeleteSession = async () => {
    if (!session) return;
    showAlert('Delete Session', 'Are you sure you want to delete this session? This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setLoading(true);
          const response = await apiClient<any>(`/v1/scan-session/${session.id}`, { method: 'DELETE' });
          setLoading(false);
          if (response.status >= 200 && response.status < 300) {
            bottomSheetModalRef.current?.dismiss();
            setSession(null);
            setSessions((prev) => prev.filter((s) => s.id !== session.id));
          } else {
            showAlert('Error', response.errorMessage || 'Failed to delete session');
          }
        },
      },
    ]);
  };

  const openSessionDetails = (item: any) => {
    setSession(item);
    setResults({
      ripe: item.ripe_count || 0,
      unripe: item.unripe_count || 0,
      healthy: item.healthy_count || 0,
      defect: item.defect_count || 0,
    });
    bottomSheetModalRef.current?.present();
  };

  const renderBackdrop = useCallback(
    (props: any) => <BottomSheetBackdrop {...props} disappearsOnIndex={-1} appearsOnIndex={0} />,
    []
  );

  return (
    <KeyboardAvoidingView
      style={[styles.container, { paddingTop: insets.top }]}
      behavior="padding"
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 60}
    >
      <Text style={styles.title}>Your Sessions</Text>

      <FlatList
        data={sessions}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingBottom: 20 }}
        ListEmptyComponent={<Text style={{ textAlign: 'center', marginTop: 20, color: '#999' }}>No sessions found.</Text>}
        renderItem={({ item }) => (
          <Button variant="ghost" style={styles.sessionItem} onPress={() => openSessionDetails(item)}>
            <View style={{ flex: 1, alignItems: 'flex-start' }}>
              <Text style={styles.sessionName}>{item.inventory_name}</Text>
              <Text style={styles.sessionDate}>{formatLocalDateTime(item.started_at)}</Text>
            </View>
            <View style={[styles.statusBadge, { backgroundColor: item.status === 'active' ? '#E8F5E9' : item.status === 'ended' ? '#FFEBEE' : '#E3F2FD' }]}>
              <Text style={[styles.statusText, { color: item.status === 'active' ? '#2E7D32' : item.status === 'ended' ? '#C62828' : '#1565C0' }]}>
                {item.status.toUpperCase()}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={24} color="#ccc" style={{ marginLeft: 8 }} />
          </Button>
        )}
      />

      <View style={styles.createContainer}>
        <Text style={styles.subtitle}>Create New Session</Text>
        <TextInput
          style={styles.input}
          placeholder="Inventory Name (e.g., Batch A)"
          value={inventoryName}
          onChangeText={setInventoryName}
        />
        <Button onPress={handleCreateSession} disabled={loading} title="Create Session" />
      </View>

      <BottomSheetModal
        ref={bottomSheetModalRef}
        index={1}
        snapPoints={snapPoints}
        backdropComponent={renderBackdrop}
        onDismiss={() => setSession(null)}
        onChange={(index) => setIsBottomSheetOpen(index >= 0)}
      >
        <BottomSheetScrollView contentContainerStyle={[styles.bottomSheetContent, { paddingBottom: insets.bottom + 120 }]}>
          {session && (
            <>
              <Text style={styles.sheetTitle}>{session.inventory_name}</Text>
              <Text style={styles.sheetSubtitle}>Status: {session.status.toUpperCase()}</Text>

              <Card style={styles.resultsCard}>
                <Text style={styles.resultsTitle}>Live Results</Text>
                <View style={styles.resultsGrid}>
                  <View style={styles.resultItem}><Text style={styles.resultLabel}>Ripe</Text><Text style={[styles.resultValue, { color: '#FFC107' }]}>{results.ripe}</Text></View>
                  <View style={styles.resultItem}><Text style={styles.resultLabel}>Unripe</Text><Text style={[styles.resultValue, { color: '#4CAF50' }]}>{results.unripe}</Text></View>
                  <View style={styles.resultItem}><Text style={styles.resultLabel}>Healthy</Text><Text style={[styles.resultValue, { color: '#2196F3' }]}>{results.healthy}</Text></View>
                  <View style={styles.resultItem}><Text style={styles.resultLabel}>Defect</Text><Text style={[styles.resultValue, { color: '#F44336' }]}>{results.defect}</Text></View>
                </View>
              </Card>

              {session.status === 'pending' && (
                <Button onPress={handleEnterSession} disabled={loading} title="Start Scanning" />
              )}

              {session.status === 'active' && (
                <View style={{ gap: 8, marginTop: 16 }}>
                  <Button onPress={() => {
                    bottomSheetModalRef.current?.dismiss();
                    router.push({ pathname: '/scan/live-scan', params: { sessionId: session.id } });
                  }} title="Resume Scanning" />
                  <Button style={{ backgroundColor: '#F44336' }} onPress={handleEndSession} disabled={loading} title="End Session" />
                </View>
              )}

              {session.status === 'ended' && (
                <Button style={{ backgroundColor: session.inventory_stock_id ? '#9E9E9E' : '#4CAF50', marginTop: 16 }} onPress={handleMoveToInventory} disabled={loading || !!session.inventory_stock_id} title={session.inventory_stock_id ? "Moved to Inventory" : "Move to Inventory"} />
              )}

              <Button
                variant="ghost"
                style={{ marginTop: 24, borderWidth: 1, borderColor: '#FFCDD2', borderRadius: 12 }}
                onPress={handleDeleteSession}
                disabled={loading}
                title="Delete Session"
                textStyle={{ color: '#D32F2F' }}
              />
            </>
          )}
        </BottomSheetScrollView>
      </BottomSheetModal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 24,
    backgroundColor: '#F5F5F5',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    marginVertical: 16,
    color: Colors.light.text,
  },
  subtitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 12,
    color: Colors.light.text,
  },
  sessionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF',
    padding: 16,
    borderRadius: 16,
    marginBottom: 12,
  },
  sessionName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: Colors.light.text,
  },
  sessionDate: {
    fontSize: 12,
    color: '#888',
    marginTop: 4,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  createContainer: {
    marginTop: 16,
    borderTopWidth: 1,
    borderColor: '#E0E0E0',
    paddingTop: 16,
  },
  input: {
    backgroundColor: '#FFF',
    padding: 16,
    borderRadius: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  bottomSheetContent: {
    flex: 1,
    padding: 24,
  },
  sheetTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: Colors.light.text,
  },
  sheetSubtitle: {
    fontSize: 16,
    color: '#666',
    marginBottom: 20,
  },
  resultsCard: {
    marginBottom: 24,
  },
  resultsTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  resultsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  resultItem: {
    width: '46%',
    backgroundColor: '#F9F9F9',
    padding: 12,
    borderRadius: 12,
  },
  resultLabel: {
    fontSize: 14,
    color: '#666',
  },
  resultValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: Colors.light.text,
    marginTop: 4,
  },
});
