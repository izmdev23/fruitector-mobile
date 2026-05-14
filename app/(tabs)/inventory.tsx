import { Ionicons } from '@expo/vector-icons';
import { BottomSheetBackdrop, BottomSheetModal, BottomSheetScrollView } from '@gorhom/bottom-sheet';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useBottomTabBarHeight } from '@react-navigation/bottom-tabs';
import { useFocusEffect } from 'expo-router';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Switch, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { apiClient } from '../../api/client';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Colors } from '../../constants/theme';
import { useBottomSheetBackHandler } from '../../hooks/useBottomSheetBackHandler';
import { useCustomAlert } from '../../providers/CustomAlertProvider';
import { formatLocalDate } from '../../utils/date';

const formatNumber = (val: string, allowDecimal = true) => {
  if (!val || val === '0') return val === '0' ? '0' : '';
  let cleaned = val.replace(/[^0-9.]/g, '');
  const parts = cleaned.split('.');
  if (parts.length > 2) cleaned = parts[0] + '.' + parts.slice(1).join('');
  if (!allowDecimal) cleaned = cleaned.replace(/\./g, '');

  if (cleaned.length > 1 && cleaned.startsWith('0') && cleaned[1] !== '.') {
    cleaned = cleaned.substring(1);
  }
  if (cleaned.startsWith('00')) cleaned = '0';

  const [intPart, decPart] = cleaned.split('.');
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return decPart !== undefined ? `${formattedInt}.${decPart}` : formattedInt;
};

const parseNumber = (val: string, allowDecimal = true) => {
  let cleaned = val.replace(/[^0-9.]/g, '');
  if (!allowDecimal) cleaned = cleaned.replace(/\./g, '');
  const parts = cleaned.split('.');
  if (parts.length > 2) cleaned = parts[0] + '.' + parts.slice(1).join('');

  if (cleaned.length > 1 && cleaned.startsWith('0') && cleaned[1] !== '.') {
    cleaned = cleaned.substring(1);
  }
  if (cleaned.startsWith('00')) cleaned = '0';

  return cleaned;
};

const NumericInput = React.memo(({ value, onChangeText, allowDecimal = true, ...props }: any) => {
  const [localValue, setLocalValue] = useState(formatNumber(value, allowDecimal));
  const lastValueRef = useRef(value);

  React.useEffect(() => {
    if (value !== lastValueRef.current) {
      setLocalValue(formatNumber(value, allowDecimal));
      lastValueRef.current = value;
    }
  }, [value, allowDecimal]);

  const handleChange = (text: string) => {
    const cleaned = parseNumber(text, allowDecimal);
    const formatted = formatNumber(cleaned, allowDecimal);
    setLocalValue(formatted);
    lastValueRef.current = cleaned;
    onChangeText(cleaned);
  };

  return (
    <TextInput
      {...props}
      value={localValue}
      onChangeText={handleChange}
      selectTextOnFocus={true}
      keyboardType="numeric"
    />
  );
});

export default function InventoryScreen() {
  const { showAlert } = useCustomAlert();
  const [inventoryData, setInventoryData] = useState<any[]>([]);
  const [fifoData, setFifoData] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedStock, setSelectedStock] = useState<any>(null);
  const [editValues, setEditValues] = useState<any>({});
  const [manualModalVisible, setManualModalVisible] = useState(false);
  const [isEditingBatch, setIsEditingBatch] = useState(false);
  const [sellModalVisible, setSellModalVisible] = useState(false);
  const [discardModalVisible, setDiscardModalVisible] = useState(false);

  // Transactions State
  const [saleTransactions, setSaleTransactions] = useState<any[]>([]);
  const [transactionsLoading, setTransactionsLoading] = useState(false);
  const [transactionsModalVisible, setTransactionsModalVisible] = useState(false);
  const [transactionsModalData, setTransactionsModalData] = useState<any[]>([]);
  const [transactionsModalLoading, setTransactionsModalLoading] = useState(false);
  const [transactionsModalOffset, setTransactionsModalOffset] = useState(0);
  const [transactionsModalHasMore, setTransactionsModalHasMore] = useState(true);
  const [transactionsFilter, setTransactionsFilter] = useState({ 
    sort_by: 'date', 
    sort_order: 'desc', 
    start_date: null as string | null, 
    end_date: null as string | null 
  });
  const [isTransactionsFilterOpen, setIsTransactionsFilterOpen] = useState(false);

  // Discards State
  const [discardTransactions, setDiscardTransactions] = useState<any[]>([]);
  const [discardsLoading, setDiscardsLoading] = useState(false);
  const [discardsModalVisible, setDiscardsModalVisible] = useState(false);
  const [discardsModalData, setDiscardsModalData] = useState<any[]>([]);
  const [discardsModalLoading, setDiscardsModalLoading] = useState(false);
  const [discardsModalOffset, setDiscardsModalOffset] = useState(0);
  const [discardsModalHasMore, setDiscardsModalHasMore] = useState(true);
  const [discardsFilter, setDiscardsFilter] = useState({ 
    ripeness: 'all', 
    health: 'all', 
    sort: 'desc',
    start_date: null as string | null,
    end_date: null as string | null
  });
  const [isDiscardsFilterOpen, setIsDiscardsFilterOpen] = useState(false);

  const [isBottomSheetOpen, setIsBottomSheetOpen] = useState(false);

  const insets = useSafeAreaInsets();
  const tabBarHeight = useBottomTabBarHeight();

  const bottomSheetModalRef = useRef<BottomSheetModal>(null);
  const snapPoints = useMemo(() => ['50%', '80%'], []);
  useBottomSheetBackHandler(bottomSheetModalRef, isBottomSheetOpen, setIsBottomSheetOpen);

  const fetchData = async () => {
    try {
      const [invResponse, fifoResponse] = await Promise.all([
        apiClient<any>('/v1/inventory', { method: 'GET' }),
        apiClient<any>('/v1/inventory/fifo', { method: 'GET' })
      ]);
      if (invResponse.status === 200) setInventoryData(invResponse.data || []);
      if (fifoResponse.status === 200) setFifoData(fifoResponse.data || []);
    } catch (e) {
      console.error(e);
    }
  };

  useFocusEffect(
    React.useCallback(() => {
      fetchData();
    }, [])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  };

  const refreshTransactions = async (stockId: string) => {
    setTransactionsLoading(true);
    try {
      const resp = await apiClient<any>(`/v1/inventory/${stockId}/transactions?limit=5&offset=0`, { method: 'GET' });
      if (resp.status === 200) {
        setSaleTransactions(resp.data || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setTransactionsLoading(false);
    }
  };

  const refreshDiscards = async (stockId: string) => {
    setDiscardsLoading(true);
    try {
      const resp = await apiClient<any>(`/v1/inventory/${stockId}/discards?limit=5&offset=0`, { method: 'GET' });
      if (resp.status === 200) {
        setDiscardTransactions(resp.data || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setDiscardsLoading(false);
    }
  };

  const openStockDetails = async (item: any) => {
    setSelectedStock(item);
    setEditValues({
      quantity: item.quantity?.toString() || '0',
      sold_quantity: item.sold_quantity?.toString() || '0',
      total_weight: item.total_weight?.toString() || '0',
      sold_weight: item.sold_weight?.toString() || '0',
      acquisition_cost: item.acquisition_cost?.toString() || '0',
      selling_price_per_kg: item.selling_price_per_kg?.toString() || '0',
      discarded_weight: item.discarded_weight?.toString() || '0',
      total_discount: item.total_discount?.toString() || '0',
    });
    bottomSheetModalRef.current?.present();
    await Promise.all([
      refreshTransactions(item.id),
      refreshDiscards(item.id)
    ]);
  };

  const loadMoreTransactions = async (reset = false) => {
    if (!selectedStock) return;
    if (!reset && (!transactionsModalHasMore || transactionsModalLoading)) return;
    
    setTransactionsModalLoading(true);
    const newOffset = reset ? 0 : transactionsModalOffset;
    try {
      let url = `/v1/inventory/${selectedStock.id}/transactions?limit=15&offset=${newOffset}&sort_by=${transactionsFilter.sort_by}&sort_order=${transactionsFilter.sort_order}`;
      if (transactionsFilter.start_date) url += `&start_date=${transactionsFilter.start_date}`;
      if (transactionsFilter.end_date) url += `&end_date=${transactionsFilter.end_date}`;

      const resp = await apiClient<any>(url, { method: 'GET' });
      if (resp.status === 200) {
        const newData = resp.data || [];
        if (newData.length < 15) {
          setTransactionsModalHasMore(false);
        } else {
          setTransactionsModalHasMore(true);
        }
        setTransactionsModalData(prev => reset ? newData : [...prev, ...newData]);
        setTransactionsModalOffset(newOffset + newData.length);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setTransactionsModalLoading(false);
    }
  };

  React.useEffect(() => {
    if (transactionsModalVisible) {
      loadMoreTransactions(true);
    }
  }, [transactionsModalVisible, transactionsFilter.sort_by, transactionsFilter.sort_order, transactionsFilter.start_date, transactionsFilter.end_date]);

  const loadMoreDiscards = async (reset = false) => {
    if (!selectedStock) return;
    if (!reset && (!discardsModalHasMore || discardsModalLoading)) return;

    setDiscardsModalLoading(true);
    const newOffset = reset ? 0 : discardsModalOffset;
    try {
      let url = `/v1/inventory/${selectedStock.id}/discards?limit=15&offset=${newOffset}&sort=${discardsFilter.sort}`;
      if (discardsFilter.ripeness !== 'all') url += `&ripeness=${discardsFilter.ripeness}`;
      if (discardsFilter.health !== 'all') url += `&health=${discardsFilter.health}`;
      if (discardsFilter.start_date) url += `&start_date=${discardsFilter.start_date}`;
      if (discardsFilter.end_date) url += `&end_date=${discardsFilter.end_date}`;

      const resp = await apiClient<any>(url, { method: 'GET' });
      if (resp.status === 200) {
        const newData = resp.data || [];
        if (newData.length < 15) {
          setDiscardsModalHasMore(false);
        } else {
          setDiscardsModalHasMore(true);
        }
        setDiscardsModalData(prev => reset ? newData : [...prev, ...newData]);
        setDiscardsModalOffset(newOffset + newData.length);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setDiscardsModalLoading(false);
    }
  };

  React.useEffect(() => {
    if (discardsModalVisible) {
      loadMoreDiscards(true);
    }
  }, [discardsModalVisible, discardsFilter.ripeness, discardsFilter.health, discardsFilter.sort, discardsFilter.start_date, discardsFilter.end_date]);

  const handleDeleteStock = async () => {
    if (!selectedStock) return;
    showAlert('Delete Batch', `Are you sure you want to delete "${selectedStock.name}"? This cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const response = await apiClient<any>(`/v1/inventory/${selectedStock.id}`, { method: 'DELETE' });
          if (response.status >= 200 && response.status < 300) {
            bottomSheetModalRef.current?.dismiss();
            setSelectedStock(null);
            setInventoryData((prev) => prev.filter((s) => s.id !== selectedStock.id));
            setFifoData((prev) => prev.filter((s) => s.id !== selectedStock.id));
          } else {
            showAlert('Error', response.errorMessage || 'Failed to delete batch');
          }
        },
      },
    ]);
  };

  const renderFIFO = () => {
    if (fifoData.length === 0) return null;
    return (
      <View style={styles.fifoContainer}>
        <Text style={styles.fifoTitle}>FIFO Queue (Next in Line)</Text>
        <Text style={styles.fifoSubtitle}>Sell these batches first to minimize waste</Text>
        {fifoData.map((item, index) => {
          const totalW = parseFloat(item.total_weight || '0');
          const soldW = parseFloat(item.sold_weight || '0');
          const discW = parseFloat(item.discarded_weight || '0');
          const remaining = Math.max(0, totalW - soldW - discW);

          const addedDate = new Date(item.date_added);
          const now = new Date();
          const diffDays = (now.getTime() - addedDate.getTime()) / (1000 * 3600 * 24);
          const isNew = diffDays <= 1;
          const isOld = diffDays > 5;
          const isNext = index === 0;

          return (
            <Pressable
              key={item.id}
              style={[styles.itemCard, { flexDirection: 'column', alignItems: 'flex-start', padding: 16, borderLeftWidth: isNext ? 4 : 0, borderLeftColor: '#FFC107' }]}
              onPress={() => openStockDetails(item)}
              android_ripple={{ color: 'rgba(0, 0, 0, 0.1)', foreground: true }}
            >
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                {isNext && <Badge label="NEXT" type="NEXT" />}
                {isNew && <Badge label="NEW STOCK" type="NEW STOCK" />}
                {isOld && !isNew && <Badge label="OLD STOCK" type="OLD STOCK" />}
              </View>

              <Text style={styles.fifoBatchName}>{item.name}</Text>

              <View style={{ marginTop: 12, gap: 6 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Ionicons name="cube-outline" size={16} color="#666" />
                  <Text style={styles.fifoDetailText}>Remaining: {remaining.toFixed(2)} kg</Text>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Ionicons name="calendar-outline" size={16} color="#666" />
                  <Text style={styles.fifoDetailText}>Added: {formatLocalDate(item.date_added)}</Text>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Ionicons name="pricetag-outline" size={16} color="#666" />
                  <Text style={styles.fifoDetailText}>Price: ₱{Number(item.selling_price_per_kg || 0).toLocaleString()}/kg</Text>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Ionicons name="cash-outline" size={16} color="#666" />
                  <Text style={styles.fifoDetailText}>Cost: ₱{Number(item.acquisition_cost || 0).toLocaleString()}</Text>
                </View>
              </View>
            </Pressable>
          );
        })}
        <View style={{ height: 80 }} />
      </View>
    );
  };

  const renderHeader = () => (
    <View style={{ marginBottom: 12 }}>
      <Text style={styles.fifoTitle}>All Inventory</Text>
    </View>
  );

  const renderBackdrop = useCallback(
    (props: any) => <BottomSheetBackdrop {...props} disappearsOnIndex={-1} appearsOnIndex={0} />,
    []
  );

  const renderInventoryItem = ({ item }: { item: any }) => {
    return (
      <Pressable
        style={styles.itemCard}
        onPress={() => openStockDetails(item)}
        android_ripple={{ color: 'rgba(0, 0, 0, 0.1)', foreground: true }}
      >
        <View style={{ flex: 1, alignItems: 'flex-start' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text style={styles.batchName}>{item.name}</Text>
            {item.is_sold && <View style={{ marginLeft: 8 }}><Badge label="SOLD" type="SOLD" /></View>}
          </View>
          <Text style={styles.detailText}>Added: {formatLocalDate(item.date_added)}</Text>
        </View>
        <View style={{ alignItems: 'flex-end', justifyContent: 'center' }}>
          <Text style={styles.quantityText}>{item.total_weight || 0} kg</Text>
          {item.sold_weight > 0 && <Text style={{ fontSize: 10, color: '#666' }}>{item.sold_weight} kg Sold</Text>}
        </View>
        <Ionicons name="chevron-forward" size={24} color="#ccc" style={{ marginLeft: 8 }} />
      </Pressable>
    );
  };

  const onBatchUpdate = (updated: any) => {
    setInventoryData((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
    setFifoData((prev) => {
      if (updated.is_sold) return prev.filter((s) => s.id !== updated.id);
      return prev.map((s) => (s.id === updated.id ? { ...s, ...updated } : s));
    });
    setSelectedStock(updated);
    setEditValues({
      quantity: updated.quantity?.toString() || '0',
      sold_quantity: updated.sold_quantity?.toString() || '0',
      total_weight: updated.total_weight?.toString() || '0',
      sold_weight: updated.sold_weight?.toString() || '0',
      acquisition_cost: updated.acquisition_cost?.toString() || '0',
      selling_price_per_kg: updated.selling_price_per_kg?.toString() || '0',
      discarded_weight: updated.discarded_weight?.toString() || '0',
      total_discount: updated.total_discount?.toString() || '0',
    });
    refreshTransactions(updated.id);
    refreshDiscards(updated.id);
  };

  const openAddBatch = () => {
    setIsEditingBatch(false);
    setManualModalVisible(true);
  };

  const openEditBatch = () => {
    setIsEditingBatch(true);
    setManualModalVisible(true);
  };


  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.headerContainer}>
        <Text style={styles.pageTitle}>Inventory</Text>
        <Pressable
          style={styles.addButton}
          onPress={openAddBatch}
          android_ripple={{ color: 'rgba(0, 0, 0, 0.4)', borderless: true, radius: 24 }}
        >
          <Ionicons name="add" size={16} color="#FFF" />
        </Pressable>
      </View>
      <FlatList
        data={inventoryData}
        keyExtractor={(item, index) => item.id || index.toString()}
        renderItem={renderInventoryItem}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        ListHeaderComponent={renderHeader}
        ListFooterComponent={renderFIFO}
        ListEmptyComponent={<Text style={styles.emptyText}>No inventory stocks available.</Text>}
      />

      <BottomSheetModal
        ref={bottomSheetModalRef}
        index={1}
        snapPoints={snapPoints}
        backdropComponent={renderBackdrop}
        onDismiss={() => setSelectedStock(null)}
        onChange={(index) => setIsBottomSheetOpen(index >= 0)}
      >
        <BottomSheetScrollView contentContainerStyle={[styles.bottomSheetContent, { paddingBottom: tabBarHeight + 120 }]}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            keyboardVerticalOffset={Platform.OS === 'ios' ? 100 : 0}
          >
            {selectedStock && (
              <View key={selectedStock.id}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>

                  <View style={{ flex: 1 }}>
                    <Text style={styles.sheetTitle}>{selectedStock.name}</Text>
                    <Text style={styles.sheetSubtitle}>Stock Details</Text>
                  </View>
                  {selectedStock.is_sold && <Badge label="SOLD" type="SOLD" />}
                </View>

                {selectedStock.is_sold && (
                  <View style={{ backgroundColor: '#F5F5F5', padding: 12, borderRadius: 12, marginVertical: 12, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#E0E0E0' }}>
                    <Ionicons name="lock-closed" size={18} color="#757575" style={{ marginRight: 10 }} />
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 13, color: '#616161', fontWeight: 'bold' }}>Read-Only Mode</Text>
                      <Text style={{ fontSize: 11, color: '#757575' }}>This batch is marked as sold. Unlock it to make changes.</Text>
                    </View>
                  </View>
                )}

                <Card style={styles.detailsCard}>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Total Weight (kg):</Text>
                    <Text style={styles.detailValue}>{selectedStock.total_weight || 0}</Text>
                  </View>

                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Acquisition Cost (₱):</Text>
                    <Text style={styles.detailValue}>₱{Number(selectedStock.acquisition_cost || 0).toLocaleString()}</Text>
                  </View>

                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Selling Price / kg (₱):</Text>
                    <Text style={styles.detailValue}>₱{Number(selectedStock.selling_price_per_kg || 0).toLocaleString()}</Text>
                  </View>

                  {/* Constraint Alert */}
                  {(parseFloat(editValues.acquisition_cost || '0') === 0 || parseFloat(editValues.selling_price_per_kg || '0') === 0) && (
                    <View style={{ backgroundColor: '#FFF9C4', padding: 8, borderRadius: 8, marginVertical: 8 }}>
                      <Text style={{ fontSize: 12, color: '#F57F17' }}>
                        Please enter Acquisition Cost and Selling Price to enable sales tracking.
                      </Text>
                    </View>
                  )}

                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Remaining (kg):</Text>
                    <Text style={styles.detailValue}>
                      {Math.max(0, parseFloat(editValues.total_weight || '0') - parseFloat(editValues.sold_weight || '0') - parseFloat(editValues.discarded_weight || '0')).toFixed(2)}
                    </Text>
                  </View>

                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Current Revenue (₱):</Text>
                    <Text style={[styles.detailValue, { color: '#4CAF50', fontWeight: 'bold' }]}>
                      ₱{((parseFloat(editValues.sold_weight || '0') * parseFloat(editValues.selling_price_per_kg || '0')) - parseFloat(editValues.total_discount || '0')).toLocaleString()}
                    </Text>
                  </View>

                  {parseFloat(editValues.total_discount || '0') !== 0 && (
                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>
                        {parseFloat(editValues.total_discount || '0') > 0 ? 'Discount Given (₱):' : 'Price Adjustment (₱):'}
                      </Text>
                      <Text style={[styles.detailValue, { color: parseFloat(editValues.total_discount || '0') > 0 ? '#F44336' : '#4CAF50' }]}>
                        {parseFloat(editValues.total_discount || '0') > 0 ? '-' : '+'}₱{Math.abs(parseFloat(editValues.total_discount || '0')).toLocaleString()}
                      </Text>
                    </View>
                  )}

                  <View style={[styles.detailRow, { marginTop: 8 }]}>
                    <Text style={styles.detailLabel}>Date Added:</Text>
                    <Text style={styles.detailValue}>{formatLocalDate(selectedStock.date_added)}</Text>
                  </View>

                  {/* Sold Weight — distinct section */}
                  <View style={styles.soldWeightSection}>
                    <Text style={styles.soldWeightLabel}>Sold Weight (kg)</Text>
                    <View style={[styles.detailRow, { marginBottom: 4, opacity: (parseFloat(editValues.acquisition_cost || '0') === 0 || parseFloat(editValues.selling_price_per_kg || '0') === 0) ? 0.5 : 1 }]}>
                      <TextInput
                        style={[styles.detailInput, styles.soldWeightInput, { flex: 1, backgroundColor: 'transparent', color: '#FFF' }]}
                        value={editValues.sold_weight?.toString()}
                        editable={false}
                      />
                      <Button
                        title="Sell"
                        variant="primary"
                        style={{ 
                          marginLeft: 8, 
                          backgroundColor: selectedStock.is_sold ? '#E0E0E0' : Colors.light.tint, 
                          paddingHorizontal: 16 
                        }}
                        textStyle={{ color: selectedStock.is_sold ? '#9E9E9E' : '#FFF' }}
                        disabled={selectedStock.is_sold || parseFloat(editValues.acquisition_cost || '0') === 0 || parseFloat(editValues.selling_price_per_kg || '0') === 0}
                        onPress={() => setSellModalVisible(true)}
                      />
                    </View>
                    <Text style={styles.soldWeightHint}>
                      Remaining: {Math.max(0, parseFloat(editValues.total_weight || '0') - parseFloat(editValues.sold_weight || '0') - parseFloat(editValues.discarded_weight || '0')).toFixed(2)} kg
                    </Text>
                    {(parseFloat(editValues.acquisition_cost || '0') === 0 || parseFloat(editValues.selling_price_per_kg || '0') === 0) && (
                      <Text style={styles.soldWeightWarning}>Set Acquisition Cost and Selling Price to enable</Text>
                    )}
                  </View>

                  <Button
                    title="Edit"
                    variant="ghost"
                    style={{ 
                      marginTop: 16, 
                      borderWidth: 1, 
                      borderColor: selectedStock.is_sold ? '#E0E0E0' : Colors.light.tint 
                    }}
                    textStyle={{ color: selectedStock.is_sold ? '#9E9E9E' : Colors.light.tint }}
                    onPress={openEditBatch}
                    disabled={selectedStock.is_sold}
                  />
                </Card>

                <View style={{ marginTop: 24 }}>
                  <Text style={styles.sheetSubtitle}>Fruit Statistics</Text>
                  <Card style={styles.detailsCard}>
                    <View style={styles.statsGrid}>
                      <View style={styles.statsItem}>
                        <Text style={styles.statsLabel}>Ripe</Text>
                        <Text style={[styles.statsValue, { color: '#FFC107' }]}>{selectedStock.ripe_count || 0}</Text>
                      </View>
                      <View style={styles.statsItem}>
                        <Text style={styles.statsLabel}>Unripe</Text>
                        <Text style={[styles.statsValue, { color: '#4CAF50' }]}>{selectedStock.unripe_count || 0}</Text>
                      </View>
                      <View style={styles.statsItem}>
                        <Text style={styles.statsLabel}>Healthy</Text>
                        <Text style={[styles.statsValue, { color: '#2196F3' }]}>{selectedStock.healthy_count || 0}</Text>
                      </View>
                      <View style={styles.statsItem}>
                        <Text style={styles.statsLabel}>Defect</Text>
                        <Text style={[styles.statsValue, { color: '#F44336' }]}>{selectedStock.defect_count || 0}</Text>
                      </View>
                    </View>
                    <View style={[styles.detailRow, { marginTop: 16, borderTopWidth: 1, borderColor: '#eee', paddingTop: 12 }]}>
                      <Text style={styles.detailLabel}>Total Scanned:</Text>
                      <Text style={styles.detailValue}>
                        {(selectedStock.ripe_count || 0) + (selectedStock.unripe_count || 0)}
                      </Text>
                    </View>
                    {parseFloat(editValues.discarded_weight || '0') > 0 && (
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>Discarded (kg):</Text>
                        <Text style={styles.detailValue}>{parseFloat(editValues.discarded_weight || '0').toFixed(2)}</Text>
                      </View>
                    )}
                    <Button
                      title="Discard Mangoes"
                      variant="ghost"
                      style={{ 
                        marginTop: 8, 
                        borderColor: selectedStock.is_sold ? '#E0E0E0' : '#F44336', 
                        borderWidth: 1 
                      }}
                      textStyle={{ color: selectedStock.is_sold ? '#9E9E9E' : '#F44336' }}
                      onPress={() => setDiscardModalVisible(true)}
                      disabled={selectedStock.is_sold}
                    />
                  </Card>
                </View>

                <View style={{ flexDirection: 'row', gap: 12, marginTop: 24 }}>
                  <Button
                    variant="primary"
                    style={{ flex: 1, backgroundColor: selectedStock.is_sold ? '#9E9E9E' : Colors.light.tint }}
                    onPress={async () => {
                      const newVal = !selectedStock.is_sold;
                      const action = newVal ? 'Sold' : 'Unsold';
                      showAlert(
                        `Mark as ${action}`,
                        `Are you sure you want to mark "${selectedStock.name}" as ${action.toLowerCase()}?`,
                        [
                          { text: 'Cancel', style: 'cancel' },
                          {
                            text: 'Confirm',
                            onPress: async () => {
                              const response = await apiClient<any>(`/v1/inventory/${selectedStock.id}`, {
                                method: 'PUT',
                                body: JSON.stringify({ is_sold: newVal })
                              });
                              if (response.status >= 200 && response.status < 300) {
                                const updated = response.data;
                                setInventoryData((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
                                setFifoData((prev) => {
                                  if (updated.is_sold) {
                                    return prev.filter((s) => s.id !== updated.id);
                                  }
                                  return prev.map((s) => (s.id === updated.id ? { ...s, ...updated } : s));
                                });
                                setSelectedStock(updated);
                              } else {
                                showAlert('Error', response.errorMessage || 'Failed to update batch');
                              }
                            },
                          },
                        ]
                      );
                    }}
                    title={selectedStock.is_sold ? "Mark as Unsold" : "Mark as Sold"}
                  />
                  <Button
                    variant="ghost"
                    style={{ flex: 1, borderWidth: 1, borderColor: '#FFCDD2', borderRadius: 12 }}
                    onPress={handleDeleteStock}
                    title="Delete Batch"
                    textStyle={{ color: '#D32F2F' }}
                  />
                </View>

                {/* Sales Transactions Section */}
                <View style={{ marginTop: 24 }}>
                  <Text style={styles.sheetSubtitle}>Recent Sales</Text>
                  {transactionsLoading ? (
                    <Text style={{ textAlign: 'center', marginVertical: 20, color: '#999' }}>Loading transactions...</Text>
                  ) : saleTransactions.length === 0 ? (
                    <Text style={{ textAlign: 'center', marginVertical: 20, color: '#999' }}>No sales recorded yet.</Text>
                  ) : (
                    <>
                      {saleTransactions.map((t) => (
                        <View key={t.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderColor: '#eee' }}>
                          <View>
                            <Text style={{ fontSize: 14, fontWeight: '500' }}>{formatLocalDate(t.sale_date)}</Text>
                            <Text style={{ fontSize: 12, color: '#666' }}>{t.sold_weight} kg @ ₱{t.selling_price_per_kg}/kg</Text>
                          </View>
                          <View style={{ alignItems: 'flex-end' }}>
                            <Text style={{ fontSize: 14, fontWeight: 'bold', color: '#4CAF50' }}>+₱{t.revenue}</Text>
                            {t.discount > 0 && <Text style={{ fontSize: 12, color: '#F44336' }}>-₱{t.discount}</Text>}
                          </View>
                        </View>
                      ))}
                      {saleTransactions.length === 5 && (
                        <Button
                          variant="ghost"
                          title="See More"
                          onPress={() => {
                            setTransactionsModalData(saleTransactions);
                            setTransactionsModalOffset(5);
                            setTransactionsModalHasMore(true);
                            setTransactionsModalVisible(true);
                          }}
                          style={{ marginTop: 12 }}
                        />
                      )}
                    </>
                  )}
                </View>

                {/* Discards Transactions Section */}
                <View style={{ marginTop: 24, marginBottom: 24 }}>
                  <Text style={styles.sheetSubtitle}>Recent Discards</Text>
                  {discardsLoading ? (
                    <Text style={{ textAlign: 'center', marginVertical: 20, color: '#999' }}>Loading discards...</Text>
                  ) : discardTransactions.length === 0 ? (
                    <Text style={{ textAlign: 'center', marginVertical: 20, color: '#999' }}>No discards recorded yet.</Text>
                  ) : (
                    <>
                      {discardTransactions.map((t) => (
                        <View key={t.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderColor: '#eee' }}>
                          <View>
                            <Text style={{ fontSize: 14, fontWeight: '500' }}>{formatLocalDate(t.created_at)}</Text>
                            <View style={{ flexDirection: 'row', gap: 4, marginTop: 4 }}>
                              <Badge label={t.ripeness.toUpperCase()} type={t.ripeness.toUpperCase()} small />
                              <Badge label={t.health.toUpperCase()} type={t.health.toUpperCase()} small />
                            </View>
                          </View>
                          <View style={{ alignItems: 'flex-end' }}>
                            <Text style={{ fontSize: 14, fontWeight: 'bold', color: '#F44336' }}>{t.weight} kg</Text>
                            <Text style={{ fontSize: 10, color: '#666' }}>{t.amount} pcs</Text>
                          </View>
                        </View>
                      ))}
                      <Button
                        variant="ghost"
                        title="View Discards"
                        onPress={() => {
                          setDiscardsModalData([]);
                          setDiscardsModalOffset(0);
                          setDiscardsModalHasMore(true);
                          setDiscardsModalVisible(true);
                        }}
                        style={{ marginTop: 12 }}
                      />
                    </>
                  )}
                </View>
              </View>
            )}
          </KeyboardAvoidingView>
        </BottomSheetScrollView>
      </BottomSheetModal>

      <TransactionsListModal
        visible={transactionsModalVisible}
        onClose={() => setTransactionsModalVisible(false)}
        data={transactionsModalData}
        loading={transactionsModalLoading}
        onEndReached={() => loadMoreTransactions()}
        insets={insets}
        filter={transactionsFilter}
        onApplyFilter={(f: any) => setTransactionsFilter(f)}
      />

      <DiscardsListModal
        visible={discardsModalVisible}
        onClose={() => setDiscardsModalVisible(false)}
        data={discardsModalData}
        loading={discardsModalLoading}
        onEndReached={() => loadMoreDiscards()}
        insets={insets}
        filter={discardsFilter}
        onApplyFilter={(f: any) => setDiscardsFilter(f)}
      />

      <ManualBatchModal
        visible={manualModalVisible}
        onClose={() => setManualModalVisible(false)}
        onSuccess={() => {
          setManualModalVisible(false);
          fetchData();
        }}
        isEditing={isEditingBatch}
        selectedStock={selectedStock}
        onUpdate={onBatchUpdate}
      />

      <SellModal
        visible={sellModalVisible}
        onClose={() => setSellModalVisible(false)}
        selectedStock={selectedStock}
        onSuccess={onBatchUpdate}
        editValues={editValues}
      />

      <DiscardModal
        visible={discardModalVisible}
        onClose={() => setDiscardModalVisible(false)}
        selectedStock={selectedStock}
        onSuccess={onBatchUpdate}
        editValues={editValues}
      />
    </View>
  );
}

// Sub-components
const ManualBatchModal = React.memo(({ visible, onClose, onSuccess, isEditing, selectedStock, onUpdate }: any) => {
  const { showAlert } = useCustomAlert();
  const [isAdding, setIsAdding] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [form, setForm] = useState({
    name: '',
    ripe_count: '0',
    unripe_count: '0',
    healthy_count: '0',
    defect_count: '0',
    total_weight: '0',
    acquisition_cost: '0',
    selling_price_per_kg: '0',
    date_added: new Date().toISOString().split('T')[0],
    recalculate_revenue: false,
  });

  React.useEffect(() => {
    if (visible) {
      if (isEditing && selectedStock) {
        setForm({
          name: selectedStock.name || '',
          ripe_count: selectedStock.ripe_count?.toString() || '0',
          unripe_count: selectedStock.unripe_count?.toString() || '0',
          healthy_count: selectedStock.healthy_count?.toString() || '0',
          defect_count: selectedStock.defect_count?.toString() || '0',
          total_weight: selectedStock.total_weight?.toString() || '0',
          acquisition_cost: selectedStock.acquisition_cost?.toString() || '0',
          selling_price_per_kg: selectedStock.selling_price_per_kg?.toString() || '0',
          date_added: selectedStock.date_added || '',
          recalculate_revenue: false,
        });
      } else {
        setForm({
          name: '',
          ripe_count: '0',
          unripe_count: '0',
          healthy_count: '0',
          defect_count: '0',
          total_weight: '0',
          acquisition_cost: '0',
          selling_price_per_kg: '0',
          date_added: new Date().toISOString().split('T')[0],
          recalculate_revenue: false,
        });
      }
    }
  }, [visible, isEditing, selectedStock]);

  const totalRipeness = parseInt(form.ripe_count || '0', 10) + parseInt(form.unripe_count || '0', 10);
  const totalHealth = parseInt(form.healthy_count || '0', 10) + parseInt(form.defect_count || '0', 10);
  const isMatched = totalRipeness === totalHealth;

  const handleSubmit = async () => {
    const required = ['name', 'ripe_count', 'unripe_count', 'healthy_count', 'defect_count', 'total_weight', 'acquisition_cost', 'selling_price_per_kg'];
    if (!isEditing) required.push('date_added');

    for (const key of required) {
      if (!form[key as keyof typeof form]) {
        showAlert('Required Field', `${key.replace('_', ' ')} is required.`);
        return;
      }
    }

    if (!isMatched) {
      showAlert('Quantity Mismatch', `Total Ripeness (${totalRipeness}) must match Total Health (${totalHealth}).`);
      return;
    }

    setIsAdding(true);
    try {
      if (isEditing && selectedStock) {
        const oldPrice = parseFloat(selectedStock.selling_price_per_kg || '0');
        const newPrice = parseFloat(form.selling_price_per_kg);
        const soldWeight = parseFloat(selectedStock.sold_weight || '0');
        const oldTotalDiscount = parseFloat(selectedStock.total_discount || '0');
        let newTotalDiscount = oldTotalDiscount;
        if (!form.recalculate_revenue) {
          newTotalDiscount = oldTotalDiscount + soldWeight * (newPrice - oldPrice);
        }

        const payload = {
          name: form.name,
          ripe_count: parseInt(form.ripe_count, 10),
          unripe_count: parseInt(form.unripe_count, 10),
          healthy_count: parseInt(form.healthy_count, 10),
          defect_count: parseInt(form.defect_count, 10),
          total_weight: parseFloat(form.total_weight),
          acquisition_cost: parseFloat(form.acquisition_cost),
          selling_price_per_kg: newPrice,
          total_discount: newTotalDiscount,
        };

        const response = await apiClient<any>(`/v1/inventory/${selectedStock.id}`, { method: 'PUT', body: JSON.stringify(payload) });
        if (response.status >= 200 && response.status < 300) {
          onUpdate(response.data);
          showAlert('Success', 'Batch updated successfully');
          onClose();
        } else {
          showAlert('Error', response.errorMessage || 'Failed to update batch');
        }
      } else {
        const payload = {
          ...form,
          ripe_count: parseInt(form.ripe_count, 10),
          unripe_count: parseInt(form.unripe_count, 10),
          healthy_count: parseInt(form.healthy_count, 10),
          defect_count: parseInt(form.defect_count, 10),
          total_weight: parseFloat(form.total_weight),
          acquisition_cost: parseFloat(form.acquisition_cost),
          selling_price_per_kg: parseFloat(form.selling_price_per_kg),
        };
        const response = await apiClient<any>('/v1/inventory/manual', { method: 'POST', body: JSON.stringify(payload) });
        if (response.status === 201) {
          onSuccess();
          showAlert('Success', 'Manual batch added');
        } else {
          showAlert('Error', response.errorMessage || 'Failed to add batch');
        }
      }
    } catch (e: any) {
      showAlert('Error', e.message);
    } finally {
      setIsAdding(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <ScrollView showsVerticalScrollIndicator={false}>
            <Text style={styles.modalTitle}>{isEditing ? "Edit Batch" : "Add Manual Batch"}</Text>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Batch Name</Text>
              <TextInput style={styles.modalInput} value={form.name} onChangeText={(val) => setForm(p => ({ ...p, name: val }))} />
            </View>

            {!isEditing && (
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Date Added</Text>
                <TouchableOpacity style={[styles.modalInput, { justifyContent: 'center' }]} onPress={() => setShowDatePicker(true)}>
                  <Text>{form.date_added ? new Date(form.date_added).toLocaleDateString() : 'Today'}</Text>
                </TouchableOpacity>
                {showDatePicker && (
                  <DateTimePicker
                    value={new Date(form.date_added)}
                    mode="date"
                    maximumDate={new Date()}
                    onChange={(e, d) => {
                      if (e.type === 'set' && d) {
                        setForm(p => ({ ...p, date_added: d.toISOString().split('T')[0] }));
                      }
                      setShowDatePicker(Platform.OS === 'ios');
                    }}
                  />
                )}
              </View>
            )}

            <View style={[styles.matchIndicator, { backgroundColor: isMatched ? '#E8F5E9' : '#FFEBEE' }]}>
              <Text style={[styles.matchText, { color: isMatched ? '#2E7D32' : '#C62828' }]}>
                {isMatched ? 'Quantities Match!' : totalRipeness > totalHealth ? 'Ripeness > Health' : 'Health > Ripeness'}
              </Text>
              <Text style={{ fontSize: 12, color: isMatched ? '#2E7D32' : '#C62828', marginTop: 2 }}>
                R: {totalRipeness} | H: {totalHealth}
              </Text>
            </View>

            <Text style={styles.modalSectionTitle}>Ripeness Distribution</Text>
            <View style={styles.modalRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.inputLabel}>Ripe</Text>
                <NumericInput style={styles.modalInput} allowDecimal={false} value={form.ripe_count} onChangeText={(v: any) => setForm(p => ({ ...p, ripe_count: v }))} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.inputLabel}>Unripe</Text>
                <NumericInput style={styles.modalInput} allowDecimal={false} value={form.unripe_count} onChangeText={(v: any) => setForm(p => ({ ...p, unripe_count: v }))} />
              </View>
            </View>

            <Text style={styles.modalSectionTitle}>Health Distribution</Text>
            <View style={styles.modalRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.inputLabel}>Healthy</Text>
                <NumericInput style={styles.modalInput} allowDecimal={false} value={form.healthy_count} onChangeText={(v: any) => setForm(p => ({ ...p, healthy_count: v }))} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.inputLabel}>Defect</Text>
                <NumericInput style={styles.modalInput} allowDecimal={false} value={form.defect_count} onChangeText={(v: any) => setForm(p => ({ ...p, defect_count: v }))} />
              </View>
            </View>

            <Text style={styles.modalSectionTitle}>Weight & Finance</Text>
            <Text style={styles.fruitCountHint}>Your batch has {totalRipeness} mangoes</Text>
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Total Weight (kg)</Text>
              <NumericInput style={styles.modalInput} value={form.total_weight} onChangeText={(v: any) => setForm(p => ({ ...p, total_weight: v }))} />
            </View>
            <View style={styles.modalRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.inputLabel}>Cost (₱)</Text>
                <NumericInput style={styles.modalInput} value={form.acquisition_cost} onChangeText={(v: any) => setForm(p => ({ ...p, acquisition_cost: v }))} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.inputLabel}>Price/kg (₱)</Text>
                <NumericInput style={styles.modalInput} value={form.selling_price_per_kg} onChangeText={(v: any) => setForm(p => ({ ...p, selling_price_per_kg: v }))} />
              </View>
            </View>

            {isEditing && (
              <View style={[styles.detailRow, { marginVertical: 12, alignItems: 'center' }]}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLabel}>Recalculate Revenue</Text>
                </View>
                <Switch value={form.recalculate_revenue} onValueChange={(v) => setForm(p => ({ ...p, recalculate_revenue: v }))} />
              </View>
            )}

            <View style={styles.modalFooter}>
              <Button title="Cancel" variant="ghost" onPress={onClose} />
              <Button title={isAdding ? "Saving..." : "Save"} onPress={handleSubmit} disabled={isAdding} />
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
});

const SellModal = React.memo(({ visible, onClose, selectedStock, onSuccess, editValues }: any) => {
  const { showAlert } = useCustomAlert();
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [form, setForm] = useState({ weight: '', discounted: false, desiredPrice: '', sale_date: '', precisionMode: false, fraction: '' });

  React.useEffect(() => {
    if (visible) setForm({ weight: '', discounted: false, desiredPrice: '', sale_date: '', precisionMode: false, fraction: '' });
  }, [visible]);

  const handleConfirm = async () => {
    const base = parseFloat(form.weight || '0');
    const frac = form.fraction === '1/4' ? 0.25 : form.fraction === '1/2' ? 0.5 : form.fraction === '3/4' ? 0.75 : 0;
    const saleWeight = base + frac;
    const remaining = Math.max(0, parseFloat(editValues.total_weight) - parseFloat(editValues.sold_weight) - parseFloat(editValues.discarded_weight));

    if (saleWeight <= 0 || saleWeight > remaining) {
      showAlert('Invalid Weight', 'Please check your input.');
      return;
    }

    showAlert(
      'Confirm Sale',
      `Are you sure you want to record a sale of ${saleWeight.toFixed(2)} kg for ${selectedStock?.name || 'this batch'}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm',
          onPress: async () => {
            let discountToAdd = 0;
            if (form.discounted) {
              const desired = parseFloat(form.desiredPrice || '0');
              discountToAdd = (saleWeight * parseFloat(editValues.selling_price_per_kg)) - desired;
            }

            const payload = {
              ...editValues,
              sold_weight: parseFloat(editValues.sold_weight) + saleWeight,
              total_discount: parseFloat(editValues.total_discount) + discountToAdd,
              sale_date: form.sale_date || undefined,
              quantity: parseInt(editValues.quantity),
              sold_quantity: parseInt(editValues.sold_quantity),
              total_weight: parseFloat(editValues.total_weight),
              acquisition_cost: parseFloat(editValues.acquisition_cost),
              selling_price_per_kg: parseFloat(editValues.selling_price_per_kg),
              discarded_weight: parseFloat(editValues.discarded_weight),
            };

            const resp = await apiClient<any>(`/v1/inventory/${selectedStock.id}`, { method: 'PUT', body: JSON.stringify(payload) });
            if (resp.status >= 200 && resp.status < 300) {
              onSuccess(resp.data);
              onClose();
              showAlert('Success', 'Sale recorded');
            } else {
              showAlert('Error', resp.errorMessage || 'Failed to record sale');
            }
          }
        }
      ]
    );
  };

  const insets = useSafeAreaInsets();
  const base = parseFloat(form.weight || '0');
  const frac = form.fraction === '1/4' ? 0.25 : form.fraction === '1/2' ? 0.5 : form.fraction === '3/4' ? 0.75 : 0;
  const saleWeight = base + frac;
  const pricePerKg = parseFloat(editValues.selling_price_per_kg || '0');
  const fullPrice = saleWeight * pricePerKg;
  const finalPrice = form.discounted && form.desiredPrice ? parseFloat(form.desiredPrice || '0') : fullPrice;
  const discount = Math.max(0, fullPrice - finalPrice);

  const remainingBatch = Math.max(0, parseFloat(editValues.total_weight) - parseFloat(editValues.sold_weight) - parseFloat(editValues.discarded_weight));

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable
        style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 20 }}
        onPress={onClose}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'padding'}
          style={{ width: '100%' }}
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={[styles.modalContent, {
              maxHeight: '90%',
              paddingBottom: 0,
              overflow: 'hidden',
              borderRadius: 24,
              width: '100%',
            }]}
          >
            <TouchableOpacity style={styles.absoluteClose} onPress={onClose}>
              <Ionicons name="close" size={24} color="#333" />
            </TouchableOpacity>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 120 }}>
              <Text style={[styles.modalTitle, { textAlign: 'center', marginTop: 10 }]}>Sell Mangoes</Text>
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Sale Date</Text>
                <TouchableOpacity style={styles.modalInput} onPress={() => setShowDatePicker(true)}>
                  <Text>{form.sale_date ? new Date(form.sale_date).toLocaleDateString() : 'Today'}</Text>
                </TouchableOpacity>
                {showDatePicker && (
                  <DateTimePicker
                    value={new Date()}
                    mode="date"
                    onChange={(e, d) => {
                      setShowDatePicker(false);
                      if (d) setForm(p => ({ ...p, sale_date: d.toISOString().split('T')[0] }));
                    }}
                  />
                )}
              </View>

              <View style={[styles.detailRow, { alignItems: 'center', marginBottom: 8 }]}>
                <Text style={styles.inputLabel}>Precision Mode</Text>
                <Switch value={form.precisionMode} onValueChange={(v) => setForm(p => ({ ...p, precisionMode: v, fraction: v ? '' : p.fraction }))} />
              </View>

              <View style={styles.inputGroup}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                  <Text style={styles.inputLabel}>Sold Weight (kg)</Text>
                  <Text style={{ fontSize: 12, color: '#666', fontWeight: '500' }}>{remainingBatch.toFixed(2)}kg remaining</Text>
                </View>
                <NumericInput style={styles.modalInput} allowDecimal={form.precisionMode} value={form.weight} onChangeText={(v: any) => setForm(p => ({ ...p, weight: v }))} />
                {!form.precisionMode && (
                  <View style={styles.segmentedContainer}>
                    {['1/4', '1/2', '3/4'].map(f => (
                      <TouchableOpacity key={f} style={[styles.segmentedButton, form.fraction === f && styles.segmentedActive]} onPress={() => setForm(p => ({ ...p, fraction: p.fraction === f ? '' : f }))}>
                        <Text style={[styles.segmentedText, form.fraction === f && styles.segmentedTextActive]}>{f}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              </View>

              <View style={styles.detailRow}>
                <Text style={styles.inputLabel}>Discounted</Text>
                <Switch value={form.discounted} onValueChange={(v) => setForm(p => ({ ...p, discounted: v, desiredPrice: '' }))} />
              </View>
              {form.discounted && (
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Desired Price (₱)</Text>
                  <NumericInput style={styles.modalInput} value={form.desiredPrice} onChangeText={(v: any) => setForm(p => ({ ...p, desiredPrice: v }))} />
                </View>
              )}

              <View style={[styles.summaryCard, { marginTop: 24, backgroundColor: '#FAFAFA', borderWidth: 1, borderColor: '#eee' }]}>
                <Text style={styles.summaryTitle}>Sale Summary</Text>
                <View style={{ marginBottom: 12 }}>
                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryLabel}>Weight (kg):</Text>
                    <Text style={styles.summaryValue}>{saleWeight.toFixed(2)} kg</Text>
                  </View>
                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryLabel}>Price per kg:</Text>
                    <Text style={styles.summaryValue}>₱{pricePerKg.toLocaleString()}/kg</Text>
                  </View>
                </View>
                <View style={{ paddingVertical: 12, borderTopWidth: 1, borderTopColor: '#eee' }}>
                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryLabel}>Full Price:</Text>
                    <Text style={styles.summaryValue}>₱{fullPrice.toLocaleString(undefined, { minimumFractionDigits: 2 })}</Text>
                  </View>
                  {form.discounted && (
                    <View style={styles.summaryRow}>
                      <Text style={styles.summaryLabel}>Discount:</Text>
                      <Text style={[styles.summaryValue, { color: '#F44336' }]}>-₱{discount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</Text>
                    </View>
                  )}
                </View>
              </View>
            </ScrollView>

            <View style={[styles.absoluteFooter, { paddingBottom: 20 }]}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 12, color: '#666', fontWeight: '500' }}>Final Price</Text>
                <Text style={{ fontSize: 24, fontWeight: 'bold', color: Colors.light.tint }}>
                  ₱{finalPrice.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </Text>
              </View>
              <Button title="Confirm Sale" onPress={handleConfirm} style={{ paddingHorizontal: 32 }} />
            </View>
          </Pressable>
        </KeyboardAvoidingView>
      </Pressable>
    </Modal>
  );
});

const TransactionsListModal = React.memo(({ visible, onClose, data, onEndReached, loading, insets, filter, onApplyFilter }: any) => {
  const [showFilters, setShowFilters] = useState(false);
  const [localFilter, setLocalFilter] = useState(filter);
  const [showStartPicker, setShowStartPicker] = useState(false);
  const [showEndPicker, setShowEndPicker] = useState(false);

  React.useEffect(() => {
    if (visible) setLocalFilter(filter);
  }, [visible, filter]);

  const handleApply = () => {
    onApplyFilter(localFilter);
    setShowFilters(false);
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: '#fff', paddingTop: insets.top }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, borderBottomWidth: 1, borderColor: '#eee' }}>
          <View>
            <Text style={{ fontSize: 18, fontWeight: 'bold' }}>Sales History</Text>
            <Text style={{ fontSize: 12, color: '#666' }}>View and filter all batch sales</Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TouchableOpacity onPress={() => setShowFilters(!showFilters)} style={{ padding: 8, backgroundColor: showFilters ? '#f0f0f0' : 'transparent', borderRadius: 8 }}>
              <Ionicons name="options" size={24} color={Colors.light.tint} />
            </TouchableOpacity>
            <TouchableOpacity onPress={onClose} style={{ padding: 8 }}>
              <Ionicons name="close" size={24} color="#333" />
            </TouchableOpacity>
          </View>
        </View>

        {showFilters && (
          <View style={{ padding: 16, backgroundColor: '#f9f9f9', borderBottomWidth: 1, borderColor: '#eee' }}>
            <Text style={{ fontSize: 14, fontWeight: 'bold', marginBottom: 12 }}>Filter & Sort Options</Text>
            
            <View style={{ marginBottom: 16 }}>
              <Text style={styles.inputLabel}>Sort By</Text>
              <View style={styles.segmentedContainer}>
                {[{ label: 'Date', val: 'date' }, { label: 'Revenue', val: 'price' }].map(s => (
                  <TouchableOpacity key={s.val} style={[styles.segmentedButton, localFilter.sort_by === s.val && styles.segmentedActive]} onPress={() => setLocalFilter((p: any) => ({ ...p, sort_by: s.val }))}>
                    <Text style={[styles.segmentedText, localFilter.sort_by === s.val && styles.segmentedTextActive]}>{s.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={{ marginBottom: 16 }}>
              <Text style={styles.inputLabel}>Order</Text>
              <View style={styles.segmentedContainer}>
                {[{ label: 'Highest First', val: 'desc' }, { label: 'Lowest First', val: 'asc' }].map(o => (
                  <TouchableOpacity key={o.val} style={[styles.segmentedButton, localFilter.sort_order === o.val && styles.segmentedActive]} onPress={() => setLocalFilter((p: any) => ({ ...p, sort_order: o.val }))}>
                    <Text style={[styles.segmentedText, localFilter.sort_order === o.val && styles.segmentedTextActive]}>{o.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={{ flexDirection: 'row', gap: 12, marginBottom: 16 }}>
              <View style={{ flex: 1 }}>
                <Text style={styles.inputLabel}>Start Date</Text>
                <TouchableOpacity onPress={() => setShowStartPicker(true)} style={styles.modalInput}>
                  <Text style={{ color: localFilter.start_date ? '#000' : '#999' }}>
                    {localFilter.start_date ? formatLocalDate(localFilter.start_date) : 'Select Start'}
                  </Text>
                </TouchableOpacity>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.inputLabel}>End Date</Text>
                <TouchableOpacity onPress={() => setShowEndPicker(true)} style={styles.modalInput}>
                  <Text style={{ color: localFilter.end_date ? '#000' : '#999' }}>
                    {localFilter.end_date ? formatLocalDate(localFilter.end_date) : 'Select End'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={{ flexDirection: 'row', gap: 12 }}>
              <Button title="Reset" variant="ghost" style={{ flex: 1 }} onPress={() => setLocalFilter({ sort_by: 'date', sort_order: 'desc', start_date: null, end_date: null })} />
              <Button title="Apply Changes" style={{ flex: 2 }} onPress={handleApply} />
            </View>

            {showStartPicker && (
              <DateTimePicker
                value={localFilter.start_date ? new Date(localFilter.start_date) : new Date()}
                mode="date"
                maximumDate={localFilter.end_date ? new Date(localFilter.end_date) : new Date()}
                onChange={(e, d) => {
                  if (e.type === 'set' && d) {
                    setLocalFilter((p: any) => ({ ...p, start_date: d.toISOString().split('T')[0] }));
                  }
                  setShowStartPicker(Platform.OS === 'ios');
                }}
              />
            )}
            {showEndPicker && (
              <DateTimePicker
                value={localFilter.end_date ? new Date(localFilter.end_date) : new Date()}
                mode="date"
                minimumDate={localFilter.start_date ? new Date(localFilter.start_date) : undefined}
                maximumDate={new Date()}
                onChange={(e, d) => {
                  if (e.type === 'set' && d) {
                    setLocalFilter((p: any) => ({ ...p, end_date: d.toISOString().split('T')[0] }));
                  }
                  setShowEndPicker(Platform.OS === 'ios');
                }}
              />
            )}
          </View>
        )}

        <FlatList
          data={data}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 60 }}
          renderItem={({ item }) => (
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 16, borderBottomWidth: 1, borderColor: '#eee' }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 15, fontWeight: '600' }}>{formatLocalDate(item.sale_date)}</Text>
                <Text style={{ fontSize: 13, color: '#666', marginTop: 4 }}>
                  {item.sold_weight} kg <Text style={{ color: '#999' }}>•</Text> ₱{Number(item.selling_price_per_kg).toLocaleString()}/kg
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={{ fontSize: 16, fontWeight: 'bold', color: '#4CAF50' }}>+₱{Number(item.revenue).toLocaleString()}</Text>
                {item.discount > 0 && (
                  <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2 }}>
                    <Ionicons name="trending-down" size={12} color="#F44336" style={{ marginRight: 4 }} />
                    <Text style={{ fontSize: 12, color: '#F44336' }}>-₱{Number(item.discount).toLocaleString()}</Text>
                  </View>
                )}
              </View>
            </View>
          )}
          onEndReached={onEndReached}
          onEndReachedThreshold={0.5}
          ListEmptyComponent={
            !loading ? (
              <View style={{ flex: 1, alignItems: 'center', marginTop: 80 }}>
                <Ionicons name="receipt-outline" size={64} color="#eee" />
                <Text style={{ textAlign: 'center', marginTop: 16, color: '#999', fontSize: 16 }}>No sales transactions found.</Text>
              </View>
            ) : null
          }
          ListFooterComponent={loading ? <Text style={{ textAlign: 'center', marginVertical: 24, color: '#999' }}>Loading transactions...</Text> : null}
        />
      </View>
    </Modal>
  );
});

const DiscardsListModal = React.memo(({ visible, onClose, data, onEndReached, loading, insets, filter, onApplyFilter }: any) => {
  const [showFilters, setShowFilters] = useState(false);
  const [localFilter, setLocalFilter] = useState(filter);
  const [showStartPicker, setShowStartPicker] = useState(false);
  const [showEndPicker, setShowEndPicker] = useState(false);

  React.useEffect(() => {
    if (visible) setLocalFilter(filter);
  }, [visible, filter]);

  const handleApply = () => {
    onApplyFilter(localFilter);
    setShowFilters(false);
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: '#fff', paddingTop: insets.top }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, borderBottomWidth: 1, borderColor: '#eee' }}>
          <View>
            <Text style={{ fontSize: 18, fontWeight: 'bold' }}>Discard History</Text>
            <Text style={{ fontSize: 12, color: '#666' }}>View and filter all batch discards</Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TouchableOpacity onPress={() => setShowFilters(!showFilters)} style={{ padding: 8, backgroundColor: showFilters ? '#f0f0f0' : 'transparent', borderRadius: 8 }}>
              <Ionicons name="options" size={24} color="#F44336" />
            </TouchableOpacity>
            <TouchableOpacity onPress={onClose} style={{ padding: 8 }}>
              <Ionicons name="close" size={24} color="#333" />
            </TouchableOpacity>
          </View>
        </View>

        {showFilters && (
          <View style={{ padding: 16, backgroundColor: '#fdf7f7', borderBottomWidth: 1, borderColor: '#eee' }}>
            <Text style={{ fontSize: 14, fontWeight: 'bold', marginBottom: 12 }}>Filter & Sort Options</Text>
            
            <View style={{ marginBottom: 16 }}>
              <Text style={styles.inputLabel}>Ripeness</Text>
              <View style={styles.segmentedContainer}>
                {['all', 'unripe', 'ripe'].map(r => (
                  <TouchableOpacity key={r} style={[styles.segmentedButton, localFilter.ripeness === r && styles.segmentedActive]} onPress={() => setLocalFilter((p: any) => ({ ...p, ripeness: r }))}>
                    <Text style={[styles.segmentedText, localFilter.ripeness === r && styles.segmentedTextActive]}>{r.toUpperCase()}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={{ marginBottom: 16 }}>
              <Text style={styles.inputLabel}>Health</Text>
              <View style={styles.segmentedContainer}>
                {['all', 'healthy', 'defect'].map(h => (
                  <TouchableOpacity key={h} style={[styles.segmentedButton, localFilter.health === h && styles.segmentedActive]} onPress={() => setLocalFilter((p: any) => ({ ...p, health: h }))}>
                    <Text style={[styles.segmentedText, localFilter.health === h && styles.segmentedTextActive]}>{h.toUpperCase()}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={{ marginBottom: 16 }}>
              <Text style={styles.inputLabel}>Sort Date</Text>
              <View style={styles.segmentedContainer}>
                {[{ label: 'Newest First', val: 'desc' }, { label: 'Oldest First', val: 'asc' }].map(o => (
                  <TouchableOpacity key={o.val} style={[styles.segmentedButton, localFilter.sort === o.val && styles.segmentedActive]} onPress={() => setLocalFilter((p: any) => ({ ...p, sort: o.val }))}>
                    <Text style={[styles.segmentedText, localFilter.sort === o.val && styles.segmentedTextActive]}>{o.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={{ flexDirection: 'row', gap: 12, marginBottom: 16 }}>
              <View style={{ flex: 1 }}>
                <Text style={styles.inputLabel}>Start Date</Text>
                <TouchableOpacity onPress={() => setShowStartPicker(true)} style={styles.modalInput}>
                  <Text style={{ color: localFilter.start_date ? '#000' : '#999' }}>
                    {localFilter.start_date ? formatLocalDate(localFilter.start_date) : 'Select Start'}
                  </Text>
                </TouchableOpacity>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.inputLabel}>End Date</Text>
                <TouchableOpacity onPress={() => setShowEndPicker(true)} style={styles.modalInput}>
                  <Text style={{ color: localFilter.end_date ? '#000' : '#999' }}>
                    {localFilter.end_date ? formatLocalDate(localFilter.end_date) : 'Select End'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={{ flexDirection: 'row', gap: 12 }}>
              <Button title="Reset" variant="ghost" style={{ flex: 1 }} onPress={() => setLocalFilter({ ripeness: 'all', health: 'all', sort: 'desc', start_date: null, end_date: null })} />
              <Button title="Apply Changes" style={{ flex: 2, backgroundColor: '#F44336' }} onPress={handleApply} />
            </View>

            {showStartPicker && (
              <DateTimePicker
                value={localFilter.start_date ? new Date(localFilter.start_date) : new Date()}
                mode="date"
                maximumDate={localFilter.end_date ? new Date(localFilter.end_date) : new Date()}
                onChange={(e, d) => {
                  if (e.type === 'set' && d) {
                    setLocalFilter((p: any) => ({ ...p, start_date: d.toISOString().split('T')[0] }));
                  }
                  setShowStartPicker(Platform.OS === 'ios');
                }}
              />
            )}
            {showEndPicker && (
              <DateTimePicker
                value={localFilter.end_date ? new Date(localFilter.end_date) : new Date()}
                mode="date"
                minimumDate={localFilter.start_date ? new Date(localFilter.start_date) : undefined}
                maximumDate={new Date()}
                onChange={(e, d) => {
                  if (e.type === 'set' && d) {
                    setLocalFilter((p: any) => ({ ...p, end_date: d.toISOString().split('T')[0] }));
                  }
                  setShowEndPicker(Platform.OS === 'ios');
                }}
              />
            )}
          </View>
        )}

        <FlatList
          data={data}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 60 }}
          renderItem={({ item }) => (
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 16, borderBottomWidth: 1, borderColor: '#eee' }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 15, fontWeight: '600' }}>{formatLocalDate(item.discard_date || item.created_at)}</Text>
                <View style={{ flexDirection: 'row', gap: 6, marginTop: 6 }}>
                  <Badge label={item.ripeness.toUpperCase()} type={item.ripeness.toUpperCase()} small />
                  <Badge label={item.health.toUpperCase()} type={item.health.toUpperCase()} small />
                </View>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={{ fontSize: 16, fontWeight: 'bold', color: '#F44336' }}>{item.weight} kg</Text>
                <Text style={{ fontSize: 12, color: '#666' }}>{item.amount} pieces</Text>
              </View>
            </View>
          )}
          onEndReached={onEndReached}
          onEndReachedThreshold={0.5}
          ListEmptyComponent={
            !loading ? (
              <View style={{ flex: 1, alignItems: 'center', marginTop: 80 }}>
                <Ionicons name="trash-outline" size={64} color="#eee" />
                <Text style={{ textAlign: 'center', marginTop: 16, color: '#999', fontSize: 16 }}>No discards found.</Text>
              </View>
            ) : null
          }
          ListFooterComponent={loading ? <Text style={{ textAlign: 'center', marginVertical: 24, color: '#999' }}>Loading discards...</Text> : null}
        />
      </View>
    </Modal>
  );
});

const DiscardModal = React.memo(({ visible, onClose, selectedStock, onSuccess, editValues }: any) => {
  const { showAlert } = useCustomAlert();
  const [isAdding, setIsAdding] = useState(false);
  const [form, setForm] = useState({ ripeness: 'unripe', health: 'defect', amount: '', weight: '' });

  React.useEffect(() => {
    if (visible) setForm({ ripeness: 'unripe', health: 'defect', amount: '', weight: '' });
  }, [visible]);

  const handleConfirm = async () => {
    const kg = parseFloat(form.weight || '0');
    const pcs = parseInt(form.amount || '0', 10);
    const remaining = Math.max(0, parseFloat(editValues.total_weight) - parseFloat(editValues.sold_weight) - parseFloat(editValues.discarded_weight));

    if (kg <= 0 || kg > remaining) {
      showAlert('Invalid Weight', 'Exceeds remaining weight.');
      return;
    }

    showAlert(
      'Confirm Discard',
      `Are you sure you want to discard ${kg.toFixed(2)} kg of mangoes from "${selectedStock?.name || 'this batch'}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm',
          style: 'destructive',
          onPress: async () => {
            setIsAdding(true);
            try {
              const resp = await apiClient<any>(`/v1/inventory/${selectedStock.id}/discard`, { method: 'PUT', body: JSON.stringify({ ripeness: form.ripeness, health: form.health, amount: pcs, weight: kg }) });
              if (resp.status >= 200 && resp.status < 300) {
                onSuccess(resp.data);
                onClose();
                showAlert('Success', 'Mangoes discarded');
              } else {
                showAlert('Error', resp.errorMessage || 'Failed to discard');
              }
            } finally {
              setIsAdding(false);
            }
          }
        }
      ]
    );
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <ScrollView showsVerticalScrollIndicator={false}>
            <Text style={styles.modalTitle}>Discard Mangoes</Text>
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Ripeness</Text>
              <View style={styles.segmentedContainer}>
                {['unripe', 'ripe'].map(r => (
                  <TouchableOpacity key={r} style={[styles.segmentedButton, form.ripeness === r && styles.segmentedActive]} onPress={() => setForm(p => ({ ...p, ripeness: r }))}>
                    <Text style={[styles.segmentedText, form.ripeness === r && styles.segmentedTextActive]}>{r}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Health</Text>
              <View style={styles.segmentedContainer}>
                {['healthy', 'defect'].map(h => (
                  <TouchableOpacity key={h} style={[styles.segmentedButton, form.health === h && styles.segmentedActive]} onPress={() => setForm(p => ({ ...p, health: h }))}>
                    <Text style={[styles.segmentedText, form.health === h && styles.segmentedTextActive]}>{h}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
            <View style={styles.modalRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.inputLabel}>Amount (pcs)</Text>
                <NumericInput style={styles.modalInput} allowDecimal={false} value={form.amount} onChangeText={(v: any) => setForm(p => ({ ...p, amount: v }))} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.inputLabel}>Weight (kg)</Text>
                <NumericInput style={styles.modalInput} value={form.weight} onChangeText={(v: any) => setForm(p => ({ ...p, weight: v }))} />
              </View>
            </View>
            <Button title={isAdding ? "Discarding..." : "Confirm Discard"} onPress={handleConfirm} style={{ marginTop: 16, backgroundColor: '#F44336' }} />
            <Button title="Cancel" variant="ghost" onPress={onClose} />
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
});




const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 24,
    backgroundColor: '#F5F5F5',
  },
  pageTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: Colors.light.text,
    marginBottom: 8,
  },
  list: {
    paddingHorizontal: 8,
    paddingBottom: 100,
  },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF',
    padding: 16,
    borderRadius: 16,
    marginBottom: 12,
    overflow: 'hidden',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  batchName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: Colors.light.text,
  },
  detailText: {
    fontSize: 12,
    color: '#888',
    marginTop: 4,
  },
  quantityText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: Colors.light.tint,
  },
  emptyText: {
    textAlign: 'center',
    marginTop: 32,
    color: '#999',
  },
  fifoContainer: {
    marginTop: 32,
    borderTopWidth: 1,
    borderColor: '#E0E0E0',
    paddingTop: 24,
  },
  fifoTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: Colors.light.text,
    marginBottom: 4,
  },
  fifoSubtitle: {
    fontSize: 14,
    color: '#666',
    marginBottom: 16,
  },
  fifoCard: {
    padding: 16,
    marginBottom: 12,
    overflow: 'hidden',
  },
  headerContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingRight: 24,
    marginTop: 16,
    marginBottom: 8,
  },
  addButton: {
    width: 32,
    height: 32,
    borderRadius: 24,
    backgroundColor: Colors.light.tint,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#FFF',
    borderRadius: 24,
    padding: 24,
    maxHeight: '80%',
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: Colors.light.text,
    marginBottom: 20,
  },
  inputGroup: {
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 14,
    color: '#666',
    marginBottom: 6,
  },
  modalInput: {
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 12,
    padding: 12,
    fontSize: 16,
    color: Colors.light.text,
  },
  modalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  modalFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 24,
    gap: 12,
  },
  fifoHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  fifoBatchName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: Colors.light.text,
  },
  fifoDetailText: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  bottomSheetContent: {
    flexGrow: 1,
    padding: 24,
  },
  sheetTitle: {
    fontSize: 26,
    fontWeight: 'bold',
    color: Colors.light.text,
    marginBottom: 4,
  },
  sheetSubtitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#666',
    marginBottom: 16,
  },
  detailsCard: {
    padding: 20,
    backgroundColor: '#FAFAFA',
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  detailLabel: {
    fontSize: 16,
    color: '#666',
  },
  detailValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: Colors.light.text,
    textAlign: 'right',
  },
  editableValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: Colors.light.tint,
    textAlign: 'right',
    padding: 10,
    minWidth: 80,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -12,
  },
  statsItem: {
    width: '50%',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  statsLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 2,
    textTransform: 'uppercase',
  },
  statsValue: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  detailInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 8,
    padding: 8,
    fontSize: 15,
    color: Colors.light.text,
    textAlign: 'right',
  },
  soldWeightSection: {
    backgroundColor: '#263238',
    borderRadius: 12,
    padding: 16,
    marginTop: 16,
    marginBottom: 4,
  },
  soldWeightLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#B0BEC5',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  soldWeightInput: {
    backgroundColor: '#37474F',
    borderColor: '#546E7A',
    color: '#ECEFF1',
    fontSize: 18,
    fontWeight: 'bold',
    textAlign: 'left',
    flex: 1,
  },
  soldWeightHint: {
    fontSize: 12,
    color: '#78909C',
    marginTop: 4,
  },
  soldWeightWarning: {
    fontSize: 11,
    color: '#FF8A65',
    marginTop: 4,
  },
  // Segmented
  segmentedContainer: {
    flexDirection: 'row',
    backgroundColor: '#F0F0F0',
    borderRadius: 8,
    padding: 2,
    marginTop: 4,
  },
  segmentedButton: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 6,
  },
  segmentedActive: {
    backgroundColor: '#FFF',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 1.41,
  },
  segmentedText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  segmentedTextActive: {
    color: Colors.light.tint,
    fontWeight: 'bold',
  },
  modalSectionTitle: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#999',
    marginTop: 20,
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  quantityStatusBox: {
    padding: 12,
    borderRadius: 12,
    marginVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  batchTotalHint: {
    fontSize: 14,
    fontWeight: 'bold',
    color: Colors.light.tint,
    marginBottom: 4,
  },
  matchIndicator: {
    padding: 12,
    borderRadius: 12,
    marginVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  matchText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  fruitCountHint: {
    fontSize: 14,
    fontWeight: 'bold',
    color: Colors.light.tint,
    marginBottom: 8,
  },
  summaryCard: {
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
  },
  summaryTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 12,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  summaryLabel: {
    fontSize: 14,
    color: '#666',
  },
  summaryValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
  },
  absoluteClose: {
    position: 'absolute',
    top: 16,
    left: 16,
    zIndex: 10,
    padding: 8,
  },
  absoluteFooter: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#FFF',
    borderTopWidth: 1,
    borderTopColor: '#eee',
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
});
