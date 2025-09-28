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
  Dimensions
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';

import { dashboardApi, Apartment, Pledge } from '../../services/api';
import { useAuth } from '../../services/AuthContext';
import { MainStackParamList } from '../../navigation/MainNavigator';

type DashboardNavigationProp = StackNavigationProp<MainStackParamList>;

const { width } = Dimensions.get('window');
const CARD_WIDTH = (width - 60) / 2;

interface DashboardMetrics {
  total_apartments: number;
  total_floor_plans: number;
  total_pledges: number;
  active_pledges: number;
  total_students: number;
  conversion_rate: number;
  avg_pledges_per_apartment: number;
  revenue_potential: number;
}

interface PledgeBreakdown {
  active: number;
  converted: number;
  cancelled: number;
}

interface PopularApartment {
  id: string;
  name: string;
  address: string;
  total_pledges: number;
  conversion_rate: number;
  revenue_potential: number;
}

interface RecentActivity {
  recent_pledges: Pledge[];
  new_students_today: number;
  pledges_today: number;
  conversions_today: number;
}

export function DashboardScreen() {
  const navigation = useNavigation<DashboardNavigationProp>();
  const { profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [pledgeBreakdown, setPledgeBreakdown] = useState<PledgeBreakdown | null>(null);
  const [popularApartments, setPopularApartments] = useState<PopularApartment[]>([]);
  const [recentActivity, setRecentActivity] = useState<RecentActivity | null>(null);

  useFocusEffect(
    React.useCallback(() => {
      loadDashboardData();
    }, [])
  );

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      const response = await dashboardApi.getOverview();

      setMetrics(response.metrics);
      setPledgeBreakdown(response.pledge_breakdown);
      setPopularApartments(response.popular_apartments);
      setRecentActivity(response.recent_activity);
    } catch (error) {
      console.error('Error loading dashboard data:', error);
      Alert.alert('Error', 'Failed to load dashboard data. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadDashboardData();
    setRefreshing(false);
  };

  const navigateToApartmentManagement = () => {
    navigation.navigate('ApartmentManagement');
  };

  const navigateToStudentAnalytics = () => {
    navigation.navigate('StudentAnalytics');
  };

  const navigateToFloorPlanManagement = () => {
    navigation.navigate('FloorPlanManagement');
  };

  const navigateToReports = () => {
    navigation.navigate('ReferralManagement');
  };

  const renderMetricCard = (title: string, value: string | number, icon: string, color: string, subtitle?: string) => (
    <View style={[styles.metricCard, { width: CARD_WIDTH }]}>
      <View style={styles.metricHeader}>
        <View style={[styles.metricIcon, { backgroundColor: `${color}20` }]}>
          <Ionicons name={icon as any} size={24} color={color} />
        </View>
      </View>
      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricTitle}>{title}</Text>
      {subtitle && <Text style={styles.metricSubtitle}>{subtitle}</Text>}
    </View>
  );

  const renderQuickAction = (title: string, icon: string, color: string, onPress: () => void) => (
    <TouchableOpacity style={styles.quickActionCard} onPress={onPress}>
      <View style={[styles.actionIcon, { backgroundColor: `${color}20` }]}>
        <Ionicons name={icon as any} size={28} color={color} />
      </View>
      <Text style={styles.actionTitle}>{title}</Text>
      <Ionicons name="chevron-forward" size={16} color="#666" />
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={styles.loadingText}>Loading dashboard...</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.contentContainer}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.welcomeText}>
          Welcome back, {profile?.full_name?.split(' ')[0] || 'Manager'}!
        </Text>
        <Text style={styles.subHeaderText}>
          Here's your property management overview
        </Text>
      </View>

      {/* Key Metrics */}
      {metrics && (
        <View style={styles.metricsSection}>
          <Text style={styles.sectionTitle}>Key Metrics</Text>
          <View style={styles.metricsGrid}>
            {renderMetricCard(
              'Total Apartments',
              metrics.total_apartments,
              'business-outline',
              '#007AFF'
            )}
            {renderMetricCard(
              'Floor Plans',
              metrics.total_floor_plans,
              'layers-outline',
              '#10B981'
            )}
            {renderMetricCard(
              'Active Pledges',
              metrics.active_pledges,
              'people-outline',
              '#F59E0B'
            )}
            {renderMetricCard(
              'Conversion Rate',
              `${(metrics.conversion_rate * 100).toFixed(1)}%`,
              'trending-up-outline',
              '#8B5CF6'
            )}
            {renderMetricCard(
              'Total Students',
              metrics.total_students,
              'school-outline',
              '#EF4444'
            )}
            {renderMetricCard(
              'Revenue Potential',
              `$${(metrics.revenue_potential / 1000).toFixed(0)}K`,
              'cash-outline',
              '#06B6D4',
              'Annual'
            )}
          </View>
        </View>
      )}

      {/* Pledge Breakdown */}
      {pledgeBreakdown && (
        <View style={styles.pledgeSection}>
          <Text style={styles.sectionTitle}>Pledge Overview</Text>
          <View style={styles.pledgeBreakdownCard}>
            <View style={styles.pledgeItem}>
              <View style={[styles.pledgeIndicator, { backgroundColor: '#10B981' }]} />
              <View style={styles.pledgeContent}>
                <Text style={styles.pledgeLabel}>Active</Text>
                <Text style={styles.pledgeValue}>{pledgeBreakdown.active}</Text>
              </View>
            </View>
            <View style={styles.pledgeItem}>
              <View style={[styles.pledgeIndicator, { backgroundColor: '#007AFF' }]} />
              <View style={styles.pledgeContent}>
                <Text style={styles.pledgeLabel}>Converted</Text>
                <Text style={styles.pledgeValue}>{pledgeBreakdown.converted}</Text>
              </View>
            </View>
            <View style={styles.pledgeItem}>
              <View style={[styles.pledgeIndicator, { backgroundColor: '#EF4444' }]} />
              <View style={styles.pledgeContent}>
                <Text style={styles.pledgeLabel}>Cancelled</Text>
                <Text style={styles.pledgeValue}>{pledgeBreakdown.cancelled}</Text>
              </View>
            </View>
          </View>
        </View>
      )}

      {/* Quick Actions */}
      <View style={styles.actionsSection}>
        <Text style={styles.sectionTitle}>Quick Actions</Text>
        <View style={styles.actionsGrid}>
          {renderQuickAction('Manage Apartments', 'business-outline', '#007AFF', navigateToApartmentManagement)}
          {renderQuickAction('Floor Plans', 'layers-outline', '#8B5CF6', navigateToFloorPlanManagement)}
          {renderQuickAction('Student Analytics', 'analytics-outline', '#10B981', navigateToStudentAnalytics)}
          {renderQuickAction('Referral Codes', 'share-outline', '#F59E0B', navigateToReports)}
        </View>
      </View>

      {/* Popular Apartments */}
      {popularApartments.length > 0 && (
        <View style={styles.popularSection}>
          <Text style={styles.sectionTitle}>Top Performing Apartments</Text>
          {popularApartments.map((apartment) => (
            <View key={apartment.id} style={styles.apartmentCard}>
              <View style={styles.apartmentHeader}>
                <Text style={styles.apartmentName}>{apartment.name}</Text>
                <Text style={styles.apartmentAddress}>{apartment.address}</Text>
              </View>
              <View style={styles.apartmentStats}>
                <View style={styles.apartmentStat}>
                  <Text style={styles.statLabel}>Pledges</Text>
                  <Text style={styles.statValue}>{apartment.total_pledges}</Text>
                </View>
                <View style={styles.apartmentStat}>
                  <Text style={styles.statLabel}>Conversion</Text>
                  <Text style={styles.statValue}>{(apartment.conversion_rate * 100).toFixed(0)}%</Text>
                </View>
                <View style={styles.apartmentStat}>
                  <Text style={styles.statLabel}>Revenue</Text>
                  <Text style={styles.statValue}>${(apartment.revenue_potential / 1000).toFixed(0)}K</Text>
                </View>
              </View>
            </View>
          ))}
        </View>
      )}

      {/* Recent Activity */}
      {recentActivity && (
        <View style={styles.activitySection}>
          <Text style={styles.sectionTitle}>Today's Activity</Text>
          <View style={styles.todayStats}>
            <View style={styles.todayStat}>
              <Text style={styles.todayNumber}>{recentActivity.new_students_today}</Text>
              <Text style={styles.todayLabel}>New Students</Text>
            </View>
            <View style={styles.todayStat}>
              <Text style={styles.todayNumber}>{recentActivity.pledges_today}</Text>
              <Text style={styles.todayLabel}>New Pledges</Text>
            </View>
            <View style={styles.todayStat}>
              <Text style={styles.todayNumber}>{recentActivity.conversions_today}</Text>
              <Text style={styles.todayLabel}>Conversions</Text>
            </View>
          </View>
        </View>
      )}
    </ScrollView>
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
  welcomeText: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 4,
  },
  subHeaderText: {
    fontSize: 16,
    color: '#6B7280',
  },
  metricsSection: {
    padding: 20,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 16,
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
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
  metricHeader: {
    marginBottom: 12,
  },
  metricIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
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
  pledgeSection: {
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  pledgeBreakdownCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  pledgeItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  pledgeIndicator: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 16,
  },
  pledgeContent: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  pledgeLabel: {
    fontSize: 16,
    color: '#374151',
    fontWeight: '500',
  },
  pledgeValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  actionsSection: {
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  actionsGrid: {
    gap: 12,
  },
  quickActionCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  actionIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  actionTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
  },
  popularSection: {
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  apartmentCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  apartmentHeader: {
    marginBottom: 16,
  },
  apartmentName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 4,
  },
  apartmentAddress: {
    fontSize: 14,
    color: '#6B7280',
  },
  apartmentStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  apartmentStat: {
    alignItems: 'center',
  },
  statLabel: {
    fontSize: 12,
    color: '#9CA3AF',
    marginBottom: 4,
  },
  statValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  activitySection: {
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  todayStats: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    flexDirection: 'row',
    justifyContent: 'space-around',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  todayStat: {
    alignItems: 'center',
  },
  todayNumber: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#007AFF',
    marginBottom: 4,
  },
  todayLabel: {
    fontSize: 12,
    color: '#6B7280',
    textAlign: 'center',
  },
});