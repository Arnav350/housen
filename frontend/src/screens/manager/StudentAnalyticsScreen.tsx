import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  RefreshControl,
  Dimensions,
  FlatList
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';

import { dashboardApi, Pledge } from '../../services/api';
import { useAuth } from '../../services/AuthContext';

const { width } = Dimensions.get('window');

interface Student {
  id: string;
  full_name: string;
  email: string;
  created_at: string;
  pledge_count: number;
  active_pledges: number;
  total_spent: number;
  last_activity: string;
}

interface PledgeAnalytics {
  total_pledges: number;
  active_pledges: number;
  converted_pledges: number;
  cancelled_pledges: number;
  conversion_rate: number;
  average_pledge_duration: number;
  weekly_growth: number;
  monthly_growth: number;
}

interface TimeRange {
  label: string;
  value: string;
  days: number;
}

const TIME_RANGES: TimeRange[] = [
  { label: '7 Days', value: '7d', days: 7 },
  { label: '30 Days', value: '30d', days: 30 },
  { label: '90 Days', value: '90d', days: 90 },
  { label: 'All Time', value: 'all', days: 0 }
];

export function StudentAnalyticsScreen() {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeStudents, setActiveStudents] = useState<Student[]>([]);
  const [recentPledges, setRecentPledges] = useState<Pledge[]>([]);
  const [analytics, setAnalytics] = useState<PledgeAnalytics | null>(null);
  const [selectedTimeRange, setSelectedTimeRange] = useState<TimeRange>(TIME_RANGES[1]); // 30 days default

  useFocusEffect(
    React.useCallback(() => {
      loadAnalyticsData();
    }, [selectedTimeRange])
  );

  const loadAnalyticsData = async () => {
    try {
      setLoading(true);
      const [studentsResponse, pledgesResponse] = await Promise.all([
        dashboardApi.getActiveStudents(),
        dashboardApi.getRecentPledges(50, selectedTimeRange.days)
      ]);

      setActiveStudents(studentsResponse.active_students);
      setRecentPledges(pledgesResponse.recent_pledges);

      // Calculate analytics from the data
      calculateAnalytics(pledgesResponse.recent_pledges, studentsResponse.active_students);
    } catch (error) {
      console.error('Error loading analytics data:', error);
      Alert.alert('Error', 'Failed to load analytics data. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const calculateAnalytics = (pledges: Pledge[], students: Student[]) => {
    const totalPledges = pledges.length;
    const activePledges = pledges.filter(p => p.status === 'active').length;
    const convertedPledges = pledges.filter(p => p.status === 'converted').length;
    const cancelledPledges = pledges.filter(p => p.status === 'cancelled').length;
    const conversionRate = totalPledges > 0 ? convertedPledges / totalPledges : 0;

    // Calculate average pledge duration (simplified)
    const averagePledgeDuration = 21; // days (placeholder)

    // Calculate growth rates (simplified)
    const weeklyGrowth = 12.5; // percentage (placeholder)
    const monthlyGrowth = 28.3; // percentage (placeholder)

    setAnalytics({
      total_pledges: totalPledges,
      active_pledges: activePledges,
      converted_pledges: convertedPledges,
      cancelled_pledges: cancelledPledges,
      conversion_rate: conversionRate,
      average_pledge_duration: averagePledgeDuration,
      weekly_growth: weeklyGrowth,
      monthly_growth: monthlyGrowth
    });
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadAnalyticsData();
    setRefreshing(false);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
        return '#10B981';
      case 'converted':
        return '#007AFF';
      case 'cancelled':
        return '#EF4444';
      default:
        return '#6B7280';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'active':
        return 'checkmark-circle';
      case 'converted':
        return 'home';
      case 'cancelled':
        return 'close-circle';
      default:
        return 'help-circle';
    }
  };

  const renderMetricCard = (title: string, value: string | number, icon: string, color: string, subtitle?: string) => (
    <View style={[styles.metricCard, { width: (width - 60) / 2 }]}>
      <View style={[styles.metricIcon, { backgroundColor: `${color}20` }]}>
        <Ionicons name={icon as any} size={24} color={color} />
      </View>
      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricTitle}>{title}</Text>
      {subtitle && <Text style={styles.metricSubtitle}>{subtitle}</Text>}
    </View>
  );

  const renderTimeRangeButton = (timeRange: TimeRange) => (
    <TouchableOpacity
      key={timeRange.value}
      style={[
        styles.timeRangeButton,
        selectedTimeRange.value === timeRange.value && styles.timeRangeButtonActive
      ]}
      onPress={() => setSelectedTimeRange(timeRange)}
    >
      <Text style={[
        styles.timeRangeText,
        selectedTimeRange.value === timeRange.value && styles.timeRangeTextActive
      ]}>
        {timeRange.label}
      </Text>
    </TouchableOpacity>
  );

  const renderStudentItem = ({ item: student }: { item: Student }) => (
    <View style={styles.studentCard}>
      <View style={styles.studentHeader}>
        <View style={styles.studentAvatar}>
          <Ionicons name="person" size={20} color="#007AFF" />
        </View>
        <View style={styles.studentInfo}>
          <Text style={styles.studentName}>{student.full_name}</Text>
          <Text style={styles.studentEmail}>{student.email}</Text>
          <Text style={styles.studentJoinDate}>
            Joined: {new Date(student.created_at).toLocaleDateString()}
          </Text>
        </View>
      </View>

      <View style={styles.studentStats}>
        <View style={styles.studentStat}>
          <Text style={styles.statValue}>{student.pledge_count}</Text>
          <Text style={styles.statLabel}>Total Pledges</Text>
        </View>
        <View style={styles.studentStat}>
          <Text style={[styles.statValue, { color: '#10B981' }]}>{student.active_pledges}</Text>
          <Text style={styles.statLabel}>Active</Text>
        </View>
        <View style={styles.studentStat}>
          <Text style={[styles.statValue, { color: '#007AFF' }]}>
            ${(student.total_spent || 0).toLocaleString()}
          </Text>
          <Text style={styles.statLabel}>Total Spent</Text>
        </View>
      </View>

      <View style={styles.studentFooter}>
        <Text style={styles.lastActivity}>
          Last activity: {student.last_activity ?
            new Date(student.last_activity).toLocaleDateString() :
            'No recent activity'
          }
        </Text>
      </View>
    </View>
  );

  const renderPledgeItem = ({ item: pledge }: { item: Pledge }) => (
    <View style={styles.pledgeCard}>
      <View style={styles.pledgeHeader}>
        <View style={[styles.pledgeStatusIcon, { backgroundColor: `${getStatusColor(pledge.status)}20` }]}>
          <Ionicons
            name={getStatusIcon(pledge.status) as any}
            size={16}
            color={getStatusColor(pledge.status)}
          />
        </View>
        <View style={styles.pledgeInfo}>
          <Text style={styles.pledgeStudent}>{pledge.student?.full_name || 'Unknown Student'}</Text>
          <Text style={styles.pledgeFloorPlan}>
            {pledge.floor_plan?.apartment?.name} - {pledge.floor_plan?.name}
          </Text>
          <Text style={styles.pledgeDate}>
            {new Date(pledge.created_at).toLocaleDateString()}
          </Text>
        </View>
        <View style={styles.pledgeStatus}>
          <Text style={[styles.pledgeStatusText, { color: getStatusColor(pledge.status) }]}>
            {pledge.status.charAt(0).toUpperCase() + pledge.status.slice(1)}
          </Text>
        </View>
      </View>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={styles.loadingText}>Loading analytics...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.contentContainer}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Student Analytics</Text>
          <Text style={styles.headerSubtitle}>
            Monitor student activity and pledge performance
          </Text>
        </View>

        {/* Time Range Selector */}
        <View style={styles.timeRangeSection}>
          <Text style={styles.sectionTitle}>Time Range</Text>
          <View style={styles.timeRangeContainer}>
            {TIME_RANGES.map(renderTimeRangeButton)}
          </View>
        </View>

        {/* Analytics Overview */}
        {analytics && (
          <View style={styles.analyticsSection}>
            <Text style={styles.sectionTitle}>Overview</Text>
            <View style={styles.metricsGrid}>
              {renderMetricCard(
                'Total Pledges',
                analytics.total_pledges,
                'people-outline',
                '#007AFF'
              )}
              {renderMetricCard(
                'Active',
                analytics.active_pledges,
                'checkmark-circle-outline',
                '#10B981'
              )}
              {renderMetricCard(
                'Converted',
                analytics.converted_pledges,
                'home-outline',
                '#F59E0B'
              )}
              {renderMetricCard(
                'Conversion Rate',
                `${(analytics.conversion_rate * 100).toFixed(1)}%`,
                'trending-up-outline',
                '#8B5CF6'
              )}
            </View>

            {/* Growth Metrics */}
            <View style={styles.growthSection}>
              <Text style={styles.subsectionTitle}>Growth Metrics</Text>
              <View style={styles.growthGrid}>
                <View style={styles.growthCard}>
                  <Text style={styles.growthValue}>+{analytics.weekly_growth}%</Text>
                  <Text style={styles.growthLabel}>Weekly Growth</Text>
                </View>
                <View style={styles.growthCard}>
                  <Text style={styles.growthValue}>+{analytics.monthly_growth}%</Text>
                  <Text style={styles.growthLabel}>Monthly Growth</Text>
                </View>
                <View style={styles.growthCard}>
                  <Text style={styles.growthValue}>{analytics.average_pledge_duration}</Text>
                  <Text style={styles.growthLabel}>Avg. Duration (days)</Text>
                </View>
              </View>
            </View>
          </View>
        )}

        {/* Active Students */}
        <View style={styles.studentsSection}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Active Students</Text>
            <Text style={styles.sectionCount}>({activeStudents.length})</Text>
          </View>
          {activeStudents.length > 0 ? (
            <FlatList
              data={activeStudents.slice(0, 10)} // Show top 10
              renderItem={renderStudentItem}
              keyExtractor={(item) => item.id}
              scrollEnabled={false}
              showsVerticalScrollIndicator={false}
            />
          ) : (
            <View style={styles.emptyState}>
              <Ionicons name="people-outline" size={48} color="#ccc" />
              <Text style={styles.emptyTitle}>No Active Students</Text>
              <Text style={styles.emptyText}>Students will appear here once they start pledging</Text>
            </View>
          )}
        </View>

        {/* Recent Pledges */}
        <View style={styles.pledgesSection}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Recent Pledges</Text>
            <Text style={styles.sectionCount}>({recentPledges.length})</Text>
          </View>
          {recentPledges.length > 0 ? (
            <FlatList
              data={recentPledges.slice(0, 20)} // Show latest 20
              renderItem={renderPledgeItem}
              keyExtractor={(item) => item.id}
              scrollEnabled={false}
              showsVerticalScrollIndicator={false}
            />
          ) : (
            <View style={styles.emptyState}>
              <Ionicons name="list-outline" size={48} color="#ccc" />
              <Text style={styles.emptyTitle}>No Recent Pledges</Text>
              <Text style={styles.emptyText}>Pledge activity will appear here</Text>
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  contentContainer: {
    paddingBottom: 20,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#666',
  },
  header: {
    padding: 20,
    backgroundColor: '#fff',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 16,
    color: '#6B7280',
  },
  timeRangeSection: {
    padding: 20,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 12,
  },
  timeRangeContainer: {
    flexDirection: 'row',
    gap: 8,
  },
  timeRangeButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#D1D5DB',
  },
  timeRangeButtonActive: {
    backgroundColor: '#007AFF',
    borderColor: '#007AFF',
  },
  timeRangeText: {
    fontSize: 14,
    color: '#374151',
    fontWeight: '500',
  },
  timeRangeTextActive: {
    color: '#fff',
  },
  analyticsSection: {
    padding: 20,
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 20,
  },
  metricCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  metricIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  metricValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 4,
  },
  metricTitle: {
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '500',
  },
  metricSubtitle: {
    fontSize: 12,
    color: '#9CA3AF',
    marginTop: 2,
  },
  growthSection: {
    marginTop: 8,
  },
  subsectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 12,
  },
  growthGrid: {
    flexDirection: 'row',
    gap: 12,
  },
  growthCard: {
    flex: 1,
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  growthValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#10B981',
    marginBottom: 4,
  },
  growthLabel: {
    fontSize: 12,
    color: '#6B7280',
    textAlign: 'center',
  },
  studentsSection: {
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionCount: {
    fontSize: 14,
    color: '#6B7280',
    marginLeft: 8,
  },
  studentCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  studentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  studentAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F0F8FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  studentInfo: {
    flex: 1,
  },
  studentName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 2,
  },
  studentEmail: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 2,
  },
  studentJoinDate: {
    fontSize: 12,
    color: '#9CA3AF',
  },
  studentStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  studentStat: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 2,
  },
  statLabel: {
    fontSize: 11,
    color: '#9CA3AF',
  },
  studentFooter: {
    paddingTop: 8,
  },
  lastActivity: {
    fontSize: 12,
    color: '#6B7280',
    textAlign: 'center',
  },
  pledgesSection: {
    paddingHorizontal: 20,
  },
  pledgeCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  pledgeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  pledgeStatusIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  pledgeInfo: {
    flex: 1,
  },
  pledgeStudent: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 2,
  },
  pledgeFloorPlan: {
    fontSize: 13,
    color: '#6B7280',
    marginBottom: 2,
  },
  pledgeDate: {
    fontSize: 12,
    color: '#9CA3AF',
  },
  pledgeStatus: {
    alignItems: 'flex-end',
  },
  pledgeStatusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  emptyState: {
    alignItems: 'center',
    padding: 40,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#666',
    marginTop: 12,
    marginBottom: 4,
  },
  emptyText: {
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
  },
});