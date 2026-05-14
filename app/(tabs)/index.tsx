import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Modal,
  FlatList
} from 'react-native';
import { BarChart, LineChart, PieChart } from 'react-native-gifted-charts';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { apiClient } from '../../api/client';
import { Card } from '../../components/Card';
import { Colors, colors } from '../../constants/theme';

type Period = '1d' | '7d' | '30d';

interface MangoStats {
  ripe: number;
  unripe: number;
  healthy: number;
  defect: number;
  period_start: string;
  period_end: string;
}

interface SalesPoint { date: string; revenue: number; }
interface DefectItem { name: string; defect_count: number; date_added: string; }
interface DiscardTransaction {
  id: string;
  stock_name: string;
  ripeness: string;
  health: string;
  amount: number;
  weight: number;
  discard_date: string;
  created_at: string;
}

const PERIOD_LABELS: Record<Period, string> = { '1d': 'Today', '7d': '7 Days', '30d': '30 Days' };

function PeriodSelector({ value, onChange }: { value: Period; onChange: (p: Period) => void }) {
  return (
    <View style={styles.periodRow}>
      {(['1d', '7d', '30d'] as Period[]).map((p) => (
        <TouchableOpacity
          key={p}
          style={[styles.periodBtn, value === p && styles.periodBtnActive]}
          onPress={() => onChange(p)}
        >
          <Text style={[styles.periodBtnText, value === p && styles.periodBtnTextActive]}>
            {PERIOD_LABELS[p]}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

function Legend({ items }: { items: { color: string; label: string; value: number }[] }) {
  return (
    <View style={styles.legendContainer}>
      {items.map((item) => (
        <View key={item.label} style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: item.color }]} />
          <Text style={styles.legendText}>{item.label}: {item.value}</Text>
        </View>
      ))}
    </View>
  );
}

export default function DashboardScreen() {
  const insets = useSafeAreaInsets();
  const screenWidth = Dimensions.get('window').width;
  const chartWidth = screenWidth - 64; // 16*2 container padding + 16*2 card padding
  const lineScrollRef = useRef<any>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      lineScrollRef.current?.scrollToEnd({ animated: false });
    }, 50);
    return () => clearTimeout(timer);
  }, [lineScrollRef.current]);

  // Mango stats filters
  const [statsSpecificDate, setStatsSpecificDate] = useState('');
  const [showModal, setShowModal] = useState<'specific' | 'discard_specific' | null>(null);
  const [mangoStats, setMangoStats] = useState<MangoStats | null>(null);

  // Discard stats
  const [discardSpecificDate, setDiscardSpecificDate] = useState('');
  const [discardStats, setDiscardStats] = useState<MangoStats | null>(null);
  const [recentDiscards, setRecentDiscards] = useState<DiscardTransaction[]>([]);

  // History modal state
  const [historyModalVisible, setHistoryModalVisible] = useState(false);
  const [allDiscards, setAllDiscards] = useState<DiscardTransaction[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyOffset, setHistoryOffset] = useState(0);
  const [hasMoreHistory, setHasMoreHistory] = useState(true);

  // Sales state
  const [salesPeriod, setSalesPeriod] = useState<Period>('7d');
  const [salesData, setSalesData] = useState<SalesPoint[]>([]);

  // Defect inventory state
  const [defectPeriod, setDefectPeriod] = useState<Period>('7d');
  const [defectData, setDefectData] = useState<DefectItem[]>([]);

  // Summary counts
  const [countData, setCountData] = useState<any>(null);
  const [profitData, setProfitData] = useState<any>(null);

  const fetchMangoStats = async (
    period: Period,
    start?: string,
    end?: string,
    specific?: string,
  ) => {
    const params: Record<string, string> = { period };
    if (specific) params.specific_date = specific;
    else if (start && end) { params.start_date = start; params.end_date = end; }
    const res = await apiClient<MangoStats>('/v1/dashboard/mango-stats', { params });
    if (res.data) setMangoStats(res.data);
  };

  const fetchSales = async (period: Period) => {
    const res = await apiClient<SalesPoint[]>('/v1/dashboard/sales', { params: { period } });
    if (res.data) setSalesData(res.data);
  };

  const fetchDefects = async (period: Period) => {
    const res = await apiClient<DefectItem[]>('/v1/dashboard/defect-inventory', { params: { period } });
    if (res.data) setDefectData(res.data);
  };

  const fetchDiscardStats = async (specific?: string) => {
    const params: Record<string, string> = { period: '30d' };
    if (specific) params.specific_date = specific;
    const res = await apiClient<MangoStats>('/v1/dashboard/discard-stats', { params });
    if (res.data) setDiscardStats(res.data);
  };

  const fetchRecentDiscards = async () => {
    const res = await apiClient<DiscardTransaction[]>('/v1/dashboard/discard-history', { params: { limit: 5 } });
    if (res.data) setRecentDiscards(res.data);
  };

  const fetchMoreHistory = async (isInitial = false) => {
    if (historyLoading || (!hasMoreHistory && !isInitial)) return;
    setHistoryLoading(true);
    const newOffset = isInitial ? 0 : historyOffset;
    try {
      const res = await apiClient<DiscardTransaction[]>('/v1/dashboard/discard-history', {
        params: { limit: 10, offset: newOffset }
      });
      if (res.data) {
        if (isInitial) {
          setAllDiscards(res.data);
        } else {
          setAllDiscards(prev => [...prev, ...res.data!]);
        }
        setHistoryOffset(newOffset + 10);
        setHasMoreHistory(res.data.length === 10);
      }
    } finally {
      setHistoryLoading(false);
    }
  };

  const fetchAll = async () => {
    const [countRes, profitRes] = await Promise.all([
      apiClient<any>('/v1/mango/count', { method: 'GET' }),
      apiClient<any>('/v1/profit/overview', { method: 'GET' }),
      fetchMangoStats('30d', undefined, undefined, statsSpecificDate),
      fetchSales(salesPeriod),
      fetchDefects(defectPeriod),
      fetchDiscardStats(discardSpecificDate),
      fetchRecentDiscards(),
    ]);
    if (countRes.data) setCountData(countRes.data);
    if (profitRes.data) setProfitData(profitRes.data);
  };

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      fetchAll().finally(() => setLoading(false));
    }, [])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchAll();
    setRefreshing(false);
  };



  // Summary derived values
  const totalScanned = countData
    ? (countData.ripe ?? 0) + (countData.unripe ?? 0) + (countData.defect ?? 0) : null;
  const profitMargin = profitData?.profit_margin_percent ?? null;
  const totalRevenue = profitData?.total_revenue ?? null;
  const totalAcquisitionCost = profitData?.total_acquisition_cost ?? null;
  const totalWeightSold = profitData?.total_weight_sold ?? 0;
  const healthyCount = countData?.healthy ?? 0;
  const threshold = countData?.threshold ?? 10;
  const isNoStocks = countData && (countData.ripe === 0 && countData.unripe === 0 && countData.defect === 0);
  const isLowStock = countData && !isNoStocks && healthyCount <= threshold;

  // Pie chart data
  const ripenessTotal = (mangoStats?.ripe ?? 0) + (mangoStats?.unripe ?? 0);
  const healthTotal = (mangoStats?.healthy ?? 0) + (mangoStats?.defect ?? 0);
  const combinedTotal = (mangoStats?.ripe ?? 0) + (mangoStats?.unripe ?? 0) + (mangoStats?.healthy ?? 0) + (mangoStats?.defect ?? 0);

  const ripenessPieData = [
    { value: mangoStats?.unripe ?? 0, color: colors.green500 },
    { value: mangoStats?.ripe ?? 0, color: colors.yellow500 },
  ];
  const healthPieData = [
    { value: mangoStats?.healthy ?? 0, color: colors.blue500 },
    { value: mangoStats?.defect ?? 0, color: colors.red500 },
  ];
  const combinedPieData = [
    { value: mangoStats?.unripe ?? 0, color: colors.green500 },
    { value: mangoStats?.ripe ?? 0, color: colors.yellow500 },
    { value: mangoStats?.healthy ?? 0, color: colors.blue500 },
    { value: mangoStats?.defect ?? 0, color: colors.red500 },
  ];

  // Discard pie chart data
  const discardRipenessTotal = (discardStats?.ripe ?? 0) + (discardStats?.unripe ?? 0);
  const discardHealthTotal = (discardStats?.healthy ?? 0) + (discardStats?.defect ?? 0);
  const discardCombinedTotal = (discardStats?.ripe ?? 0) + (discardStats?.unripe ?? 0) + (discardStats?.healthy ?? 0) + (discardStats?.defect ?? 0);

  const discardRipenessPieData = [
    { value: discardStats?.unripe ?? 0, color: colors.green500 },
    { value: discardStats?.ripe ?? 0, color: colors.yellow500 },
  ];
  const discardHealthPieData = [
    { value: discardStats?.healthy ?? 0, color: colors.blue500 },
    { value: discardStats?.defect ?? 0, color: colors.red500 },
  ];
  const discardCombinedPieData = [
    { value: discardStats?.unripe ?? 0, color: colors.green500 },
    { value: discardStats?.ripe ?? 0, color: colors.yellow500 },
    { value: discardStats?.healthy ?? 0, color: colors.blue500 },
    { value: discardStats?.defect ?? 0, color: colors.red500 },
  ];

  // Line chart
  const lineData = salesData.map((s) => ({
    value: s.revenue,
    label: s.date.slice(5),
    dataPointText: s.revenue > 0 ? `₱${s.revenue.toFixed(0)}` : '',
  }));

  // Bar chart
  const barData = defectData.map((d) => ({
    value: d.defect_count,
    label: d.name.length > 8 ? d.name.slice(0, 8) + '…' : d.name,
    frontColor: colors.red500,
  }));

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.light.tint} />
      </View>
    );
  }

  return (
    <ScrollView
      style={[styles.container, { paddingTop: insets.top }]}
      contentContainerStyle={{ paddingBottom: 100 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <Text style={styles.pageTitle}>Dashboard</Text>

      {/* Summary */}
      <Text style={styles.sectionTitle}>Overview</Text>
      <View style={styles.row}>
        <Card style={styles.metricCard}>
          <Text style={styles.metricLabel}>Total Scanned</Text>
          <Text style={styles.metricValue}>{totalScanned ?? '—'}</Text>
          <Text style={styles.metricUnit}>pcs</Text>
        </Card>
        <Card style={styles.metricCard}>
          <Text style={styles.metricLabel}>Total Sold</Text>
          <Text style={styles.metricValue}>{totalWeightSold}</Text>
          <Text style={styles.metricUnit}>kg</Text>
        </Card>
      </View>
      <View style={styles.row}>
        <Card style={styles.metricCard}>
          <Text style={styles.metricLabel}>Profit Margin</Text>
          <Text style={[styles.metricValue, { color: (profitMargin || 0) < 0 ? '#E53935' : '#43A047' }]}>
            {profitMargin !== null ? `${profitMargin}%` : '—'}
          </Text>
        </Card>
        <Card style={styles.metricCard}>
          <Text style={styles.metricLabel}>Revenue</Text>
          <Text style={styles.metricValue}>
            {totalRevenue !== null ? `₱${Number(totalRevenue).toLocaleString()}` : '—'}
          </Text>
        </Card>
      </View>

      {/* Alerts */}
      {isNoStocks ? (
        <Card style={styles.alertDanger}>
          <View style={styles.alertRow}>
            <Ionicons name="alert-circle" size={20} color="#D32F2F" />
            <Text style={styles.alertDangerText}>No stocks left!</Text>
          </View>
        </Card>
      ) : isLowStock ? (
        <Card style={styles.alertWarn}>
          <View style={styles.alertRow}>
            <Ionicons name="warning" size={20} color="#F57F17" />
            <Text style={styles.alertWarnText}>Low Stock: {healthyCount} healthy mangoes left</Text>
          </View>
        </Card>
      ) : null}

      {/* Mango classification charts */}
      <Text style={styles.sectionTitle}>Mango Classification</Text>
      <Card>
        <View style={styles.filterRow}>
          <TouchableOpacity style={styles.specificDateBtn} onPress={() => setShowModal('specific')}>
            <Ionicons name="calendar-outline" size={14} color="#555" />
            <Text style={styles.dateBtnText}>
              {statsSpecificDate ? `Date: ${statsSpecificDate}` : 'Select Date'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.todayBtn}
            onPress={async () => {
              setStatsSpecificDate('');
              await fetchMangoStats('30d', undefined, undefined, '');
            }}
          >
            <Text style={styles.todayBtnText}>Today</Text>
          </TouchableOpacity>
        </View>

        {/* Ripeness pie */}
        <Text style={styles.chartSubtitle}>Ripeness</Text>
        {ripenessTotal > 0 ? (
          <>
            <View style={styles.pieContainer}>
              <PieChart data={ripenessPieData} donut radius={70} innerRadius={40} focusOnPress />
            </View>
            <Legend items={[
              { color: colors.green500, label: 'Unripe', value: mangoStats?.unripe ?? 0 },
              { color: colors.yellow500, label: 'Ripe', value: mangoStats?.ripe ?? 0 },
            ]} />
          </>
        ) : <Text style={styles.emptyText}>No data for this period</Text>}

        {/* Health pie */}
        <Text style={[styles.chartSubtitle, { marginTop: 20 }]}>Health</Text>
        {healthTotal > 0 ? (
          <>
            <View style={styles.pieContainer}>
              <PieChart data={healthPieData} donut radius={70} innerRadius={40} focusOnPress />
            </View>
            <Legend items={[
              { color: colors.blue500, label: 'Healthy', value: mangoStats?.healthy ?? 0 },
              { color: colors.red500, label: 'Defect', value: mangoStats?.defect ?? 0 },
            ]} />
          </>
        ) : <Text style={styles.emptyText}>No data for this period</Text>}

        {/* Combined pie */}
        <Text style={[styles.chartSubtitle, { marginTop: 20 }]}>Combined</Text>
        {combinedTotal > 0 ? (
          <>
            <View style={styles.pieContainer}>
              <PieChart
                data={combinedPieData.filter((d) => d.value > 0)}
                donut radius={70} innerRadius={40} focusOnPress
              />
            </View>
            <Legend items={[
              { color: colors.green500, label: 'Unripe', value: mangoStats?.unripe ?? 0 },
              { color: colors.yellow500, label: 'Ripe', value: mangoStats?.ripe ?? 0 },
              { color: colors.blue500, label: 'Healthy', value: mangoStats?.healthy ?? 0 },
              { color: colors.red500, label: 'Defect', value: mangoStats?.defect ?? 0 },
            ]} />
          </>
        ) : <Text style={styles.emptyText}>No data for this period</Text>}
      </Card>

      {/* Sales line chart */}
      <Text style={styles.sectionTitle}>Sales Per Day</Text>
      <Card>
        <PeriodSelector
          value={salesPeriod}
          onChange={async (p) => { setSalesPeriod(p); await fetchSales(p); }}
        />
        {lineData.length > 0 && lineData.some((d) => d.value > 0) ? (
          <ScrollView
            key={salesPeriod}
            ref={lineScrollRef}
            horizontal
            showsHorizontalScrollIndicator={false}
            onContentSizeChange={() => {
              lineScrollRef.current?.scrollToEnd({ animated: false });
            }}
            nestedScrollEnabled
            contentContainerStyle={{ paddingRight: 24 }}
          >
            <LineChart
              data={lineData}
              height={180}
              width={lineData.length * 60}
              spacing={60}
              yAxisLabelWidth={45}
              color={Colors.light.tint}
              thickness={2}
              dataPointsColor={Colors.light.tint}
              dataPointsRadius={4}
              yAxisTextStyle={{ fontSize: 10, color: '#666' }}
              xAxisLabelTextStyle={{ fontSize: 9, color: '#666' }}
              curved
              curveType={1}
              curvature={0.15}
              noOfSections={4}
              rulesColor="#EEE"
              rulesType="solid"
              showVerticalLines
              verticalLinesColor="#EEE"
              yAxisColor="#DDD"
              xAxisColor="#DDD"
              formatYLabel={(v) => `₱${Number(v).toFixed(0)}`}
            />
          </ScrollView>
        ) : <Text style={styles.emptyText}>No sales data for this period</Text>}
      </Card>

      {/* Defect inventory bar chart */}
      <Text style={styles.sectionTitle}>Defect Mangoes in Inventory</Text>
      <Card>
        <PeriodSelector
          value={defectPeriod}
          onChange={async (p) => { setDefectPeriod(p); await fetchDefects(p); }}
        />
        {barData.length > 0 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <BarChart
              data={barData}
              height={180}
              width={Math.max(300, barData.length * 64)}
              barWidth={36}
              spacing={20}
              frontColor={colors.red500}
              yAxisTextStyle={{ fontSize: 10, color: '#666' }}
              xAxisLabelTextStyle={{ fontSize: 9, color: '#666' }}
              noOfSections={4}
              yAxisColor="transparent"
              xAxisColor="#DDD"
              rulesColor="#EEE"
              roundedTop
              showValuesAsTopLabel
              topLabelTextStyle={{ fontSize: 10, color: colors.red500, fontWeight: 'bold' }}
            />
          </ScrollView>
        ) : <Text style={styles.emptyText}>No defect data for this period</Text>}
      </Card>

      {/* Discard History charts */}
      <Text style={styles.sectionTitle}>Discard History</Text>
      <Card>
        <View style={styles.filterRow}>
          <TouchableOpacity style={styles.specificDateBtn} onPress={() => setShowModal('discard_specific')}>
            <Ionicons name="calendar-outline" size={14} color="#555" />
            <Text style={styles.dateBtnText}>
              {discardSpecificDate ? `Date: ${discardSpecificDate}` : 'Select Date'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.todayBtn}
            onPress={async () => {
              setDiscardSpecificDate('');
              await fetchDiscardStats('');
            }}
          >
            <Text style={styles.todayBtnText}>Today</Text>
          </TouchableOpacity>
        </View>

        {/* Ripeness discard pie */}
        <Text style={styles.chartSubtitle}>Ripeness Discarded</Text>
        {discardRipenessTotal > 0 ? (
          <>
            <View style={styles.pieContainer}>
              <PieChart data={discardRipenessPieData} donut radius={70} innerRadius={40} focusOnPress />
            </View>
            <Legend items={[
              { color: colors.green500, label: 'Unripe', value: discardStats?.unripe ?? 0 },
              { color: colors.yellow500, label: 'Ripe', value: discardStats?.ripe ?? 0 },
            ]} />
          </>
        ) : <Text style={styles.emptyText}>No discard data for this period</Text>}

        {/* Health discard pie */}
        <Text style={[styles.chartSubtitle, { marginTop: 20 }]}>Health Discarded</Text>
        {discardHealthTotal > 0 ? (
          <>
            <View style={styles.pieContainer}>
              <PieChart data={discardHealthPieData} donut radius={70} innerRadius={40} focusOnPress />
            </View>
            <Legend items={[
              { color: colors.blue500, label: 'Healthy', value: discardStats?.healthy ?? 0 },
              { color: colors.red500, label: 'Defect', value: discardStats?.defect ?? 0 },
            ]} />
          </>
        ) : <Text style={styles.emptyText}>No discard data for this period</Text>}

        {/* Combined discard pie */}
        <Text style={[styles.chartSubtitle, { marginTop: 20 }]}>Combined Discarded</Text>
        {discardCombinedTotal > 0 ? (
          <>
            <View style={styles.pieContainer}>
              <PieChart
                data={discardCombinedPieData.filter((d) => d.value > 0)}
                donut radius={70} innerRadius={40} focusOnPress
              />
            </View>
            <Legend items={[
              { color: colors.green500, label: 'Unripe', value: discardStats?.unripe ?? 0 },
              { color: colors.yellow500, label: 'Ripe', value: discardStats?.ripe ?? 0 },
              { color: colors.blue500, label: 'Healthy', value: discardStats?.healthy ?? 0 },
              { color: colors.red500, label: 'Defect', value: discardStats?.defect ?? 0 },
            ]} />
          </>
        ) : <Text style={styles.emptyText}>No discard data for this period</Text>}

        <View style={styles.divider} />
        <Text style={styles.recentTitle}>Recent Discards</Text>
        {recentDiscards.length > 0 ? (
          recentDiscards.map((item) => (
            <View key={item.id} style={styles.historyItem}>
              <View style={styles.historyMain}>
                <Text style={styles.historyName}>{item.stock_name}</Text>
                <Text style={styles.historyDate}>{new Date(item.created_at).toLocaleString()}</Text>
              </View>
              <View style={styles.historyDetails}>
                <Text style={styles.historyMeta}>
                  {item.amount}pcs • {item.weight}kg • {item.ripeness} • {item.health}
                </Text>
              </View>
            </View>
          ))
        ) : <Text style={styles.emptyTextSmall}>No recent discards</Text>}

        <TouchableOpacity
          style={styles.seeMoreBtn}
          onPress={() => {
            setHistoryModalVisible(true);
            fetchMoreHistory(true);
          }}
        >
          <Text style={styles.seeMoreText}>See More</Text>
          <Ionicons name="chevron-forward" size={16} color={Colors.light.tint} />
        </TouchableOpacity>
      </Card>

      {/* Discard History Modal */}
      <Modal
        visible={historyModalVisible}
        animationType="slide"
        onRequestClose={() => setHistoryModalVisible(false)}
      >
        <View style={[styles.historyModalContainer, { paddingTop: insets.top }]}>
          <View style={styles.historyModalHeader}>
            <TouchableOpacity onPress={() => setHistoryModalVisible(false)}>
              <Ionicons name="close" size={28} color="#333" />
            </TouchableOpacity>
            <Text style={styles.historyModalTitle}>Discard History</Text>
            <View style={{ width: 28 }} />
          </View>

          <FlatList
            data={allDiscards}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <View style={styles.historyModalItem}>
                <View style={styles.historyMain}>
                  <Text style={styles.historyName}>{item.stock_name}</Text>
                  <Text style={styles.historyDate}>{new Date(item.created_at).toLocaleString()}</Text>
                </View>
                <Text style={styles.historyMeta}>
                  {item.amount}pcs • {item.weight}kg • {item.ripeness} • {item.health}
                </Text>
              </View>
            )}
            onEndReached={() => fetchMoreHistory()}
            onEndReachedThreshold={0.5}
            ListFooterComponent={() => (
              historyLoading ? (
                <ActivityIndicator style={{ marginVertical: 20 }} color={Colors.light.tint} />
              ) : null
            )}
            ListEmptyComponent={() => (
              !historyLoading ? <Text style={styles.emptyText}>No history available</Text> : null
            )}
            contentContainerStyle={{ padding: 16 }}
          />
        </View>
      </Modal>

      {/* Date input modals */}
      {showModal && (
        <DateTimePicker
          value={
            showModal === 'specific' && statsSpecificDate ? new Date(statsSpecificDate) :
              showModal === 'discard_specific' && discardSpecificDate ? new Date(discardSpecificDate) :
                new Date()
          }
          mode="date"
          display="default"
          maximumDate={new Date()}
          onChange={(event, selectedDate) => {
            if (event.type === 'dismissed') {
              setShowModal(null);
              return;
            }
            const currentModal = showModal;
            setShowModal(null);
            if (event.type === 'set' && selectedDate) {
              const dateString = selectedDate.toISOString().split('T')[0];
              if (currentModal === 'specific') {
                setStatsSpecificDate(dateString);
                fetchMangoStats('30d', undefined, undefined, dateString);
              } else if (currentModal === 'discard_specific') {
                setDiscardSpecificDate(dateString);
                fetchDiscardStats(dateString);
              }
            }
          }}
        />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: '#F5F5F5' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  pageTitle: { fontSize: 28, fontWeight: 'bold', color: Colors.light.text, marginTop: 16, marginBottom: 8 },
  sectionTitle: { fontSize: 18, fontWeight: 'bold', marginBottom: 8, marginTop: 20, color: Colors.light.text },
  chartSubtitle: { fontSize: 14, fontWeight: '600', color: '#555', marginBottom: 8, textAlign: 'center' },
  row: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  metricCard: { flex: 1, marginHorizontal: 4, alignItems: 'center' },
  metricLabel: { fontSize: 12, color: '#888', marginBottom: 2 },
  metricValue: { fontSize: 22, fontWeight: 'bold', color: Colors.light.tint },
  metricUnit: { fontSize: 11, color: '#aaa' },
  alertDanger: { backgroundColor: '#FFEBEE', borderColor: '#EF5350', borderWidth: 1, elevation: 0, marginBottom: 4 },
  alertWarn: { backgroundColor: '#FFF9C4', borderColor: '#FBC02D', borderWidth: 1, elevation: 0, marginBottom: 4 },
  alertRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  alertDangerText: { color: '#D32F2F', fontWeight: 'bold' },
  alertWarnText: { color: '#F57F17', fontWeight: 'bold' },
  periodRow: { flexDirection: 'row', marginBottom: 12, gap: 8 },
  periodBtn: { flex: 1, paddingVertical: 7, borderRadius: 8, borderWidth: 1, borderColor: '#DDD', alignItems: 'center' },
  periodBtnActive: { backgroundColor: Colors.light.tint, borderColor: Colors.light.tint },
  periodBtnText: { fontSize: 13, color: '#555', fontWeight: '500' },
  periodBtnTextActive: { color: '#fff', fontWeight: '600' },
  dateFilterRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8, gap: 6 },
  dateBtn: {
    flex: 1, paddingVertical: 7, paddingHorizontal: 8, borderRadius: 8,
    borderWidth: 1, borderColor: '#DDD', backgroundColor: '#FAFAFA',
  },
  dateBtnText: { fontSize: 11, color: '#555', textAlign: 'center' },
  dateSep: { color: '#999' },
  searchBtn: {
    backgroundColor: Colors.light.tint, padding: 8, borderRadius: 8, alignItems: 'center', justifyContent: 'center',
  },
  specificDateBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: '#F0F0F0',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#DDD',
  },
  todayBtn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    backgroundColor: Colors.light.tint,
    borderRadius: 8,
    justifyContent: 'center',
  },
  todayBtnText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  filterRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  pieContainer: { alignItems: 'center', marginVertical: 8 },
  legendContainer: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 12, marginTop: 4 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendText: { fontSize: 12, color: '#555' },
  emptyText: { textAlign: 'center', color: '#aaa', fontSize: 13, paddingVertical: 24 },
  // Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', alignItems: 'center' },
  modalBox: { backgroundColor: '#fff', borderRadius: 16, padding: 24, width: 280, elevation: 8 },
  modalTitle: { fontSize: 16, fontWeight: 'bold', color: '#333', marginBottom: 12 },
  modalInput: {
    borderWidth: 1, borderColor: '#DDD', borderRadius: 8, paddingHorizontal: 12,
    paddingVertical: 10, fontSize: 16, marginBottom: 16,
  },
  modalRow: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
  modalCancel: { paddingVertical: 8, paddingHorizontal: 16, borderRadius: 8, borderWidth: 1, borderColor: '#DDD' },
  modalCancelText: { color: '#666' },
  modalConfirm: { paddingVertical: 8, paddingHorizontal: 16, borderRadius: 8, backgroundColor: Colors.light.tint },
  modalConfirmText: { color: '#fff', fontWeight: '600' },
  // Discard history additions
  divider: { height: 1, backgroundColor: '#EEE', marginVertical: 16 },
  recentTitle: { fontSize: 16, fontWeight: 'bold', color: '#333', marginBottom: 12 },
  historyItem: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F0F0F0' },
  historyMain: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  historyName: { fontSize: 14, fontWeight: '600', color: '#333' },
  historyDate: { fontSize: 11, color: '#999' },
  historyDetails: { flexDirection: 'row', alignItems: 'center' },
  historyMeta: { fontSize: 12, color: '#666' },
  seeMoreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    marginTop: 16,
    paddingVertical: 8,
  },
  seeMoreText: { color: Colors.light.tint, fontWeight: '600', fontSize: 14 },
  emptyTextSmall: { textAlign: 'center', color: '#aaa', fontSize: 12, paddingVertical: 12 },
  // History Modal
  historyModalContainer: { flex: 1, backgroundColor: '#FFF' },
  historyModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#EEE',
  },
  historyModalTitle: { fontSize: 18, fontWeight: 'bold', color: '#333' },
  historyModalItem: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
});
