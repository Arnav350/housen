import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  RefreshControl,
  Share,
} from 'react-native';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { Ionicons } from '@expo/vector-icons';

import { pledgeApi, referralApi, Pledge, ReferralCode } from '../../services/api';
import { useAuth } from '../../services/AuthContext';
import { MainStackParamList } from '../../navigation/MainNavigator';

type PledgeManagementNavigationProp = StackNavigationProp<MainStackParamList>;

interface PledgeWithDetails extends Pledge {
  referral_codes?: ReferralCode[];
  progress_to_next_tier?: {
    current: number;
    target: number;
    remaining: number;
    percentage: number;
  };
}

export function PledgeManagementScreen() {
  const navigation = useNavigation<PledgeManagementNavigationProp>();
  const { profile } = useAuth();
  const [pledges, setPledges] = useState<PledgeWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [updatingPledge, setUpdatingPledge] = useState<string | null>(null);

  // Reload pledges when screen comes into focus
  useFocusEffect(
    useCallback(() => {
      loadPledges();
    }, [])
  );

  const loadPledges = async () => {
    try {
      setLoading(true);
      const response = await pledgeApi.getMy();

      // Enrich pledges with additional data
      const enrichedPledges = await Promise.all(
        response.pledges.map(async pledge => {
          try {
            // Get floor plan stats for progress info
            const stats = await pledgeApi.getFloorPlanStats(pledge.floor_plan_id);

            // Get referral codes if discounts are available
            let referralCodes: ReferralCode[] = [];
            if (stats.current_discount) {
              try {
                const referralResponse = await referralApi.getByFloorPlan(pledge.floor_plan_id);
                referralCodes = referralResponse.referral_codes;
              } catch (error) {
                console.log('No referral codes available for pledge:', pledge.id);
              }
            }

            return {
              ...pledge,
              referral_codes: referralCodes,
              progress_to_next_tier: stats.progress_to_next_tier,
              current_discount: stats.current_discount,
              discounted_rent: stats.discounted_rent,
              pledge_count: stats.pledge_count,
            };
          } catch (error) {
            console.error('Error enriching pledge:', error);
            return pledge;
          }
        })
      );

      setPledges(enrichedPledges);
    } catch (error) {
      console.error('Error loading pledges:', error);
      Alert.alert('Error', 'Failed to load your pledges. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadPledges();
    setRefreshing(false);
  };

  const handleCancelPledge = async (pledgeId: string, apartmentName: string) => {
    Alert.alert(
      'Cancel Pledge',
      `Are you sure you want to cancel your pledge for ${apartmentName}? This action cannot be undone.`,
      [
        { text: 'Keep Pledge', style: 'cancel' },
        {
          text: 'Cancel Pledge',
          style: 'destructive',
          onPress: async () => {
            setUpdatingPledge(pledgeId);
            try {
              await pledgeApi.updateStatus(pledgeId, 'cancelled');
              Alert.alert('Success', 'Your pledge has been cancelled.');
              await loadPledges(); // Reload to update the list
            } catch (error: any) {
              console.error('Error cancelling pledge:', error);
              Alert.alert('Error', error.message || 'Failed to cancel pledge. Please try again.');
            } finally {
              setUpdatingPledge(null);
            }
          },
        },
      ]
    );
  };

  const handleShareReferralCode = async (code: string, pledge: PledgeWithDetails) => {
    try {
      const discount = (pledge as any).current_discount;
      const discountText = discount ? `${discount.discount_percentage}% off` : 'discount available';

      const message =
        `🏠 Great news! I unlocked a group discount!\n\n` +
        `${pledge.floor_plan?.name} at ${pledge.floor_plan?.apartment?.name}\n` +
        `${discountText} - Use code: ${code}\n\n` +
        `Join the group to get this amazing deal! 🎉`;

      await Share.share({
        message,
        title: 'Student Housing Discount!',
      });
    } catch (error) {
      console.error('Error sharing:', error);
    }
  };

  const navigateToApartment = (apartmentId: string) => {
    navigation.navigate('ApartmentDetail', { apartmentId });
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
        return '#10B981';
      case 'cancelled':
        return '#EF4444';
      case 'converted':
        return '#8B5CF6';
      default:
        return '#6B7280';
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'active':
        return 'Active';
      case 'cancelled':
        return 'Cancelled';
      case 'converted':
        return 'Converted to Lease';
      default:
        return status;
    }
  };

  const renderProgressBar = (pledge: PledgeWithDetails) => {
    const progress = pledge.progress_to_next_tier;
    if (!progress) return null;

    return (
      <View style={styles.progressContainer}>
        <View style={styles.progressHeader}>
          <Text style={styles.progressLabel}>Progress to next discount</Text>
          <Text style={styles.progressCount}>
            {progress.current}/{progress.target}
          </Text>
        </View>
        <View style={styles.progressBar}>
          <View style={[styles.progressFill, { width: `${progress.percentage}%` }]} />
        </View>
        <Text style={styles.progressText}>{progress.remaining} more pledges needed</Text>
      </View>
    );
  };

  const renderPledgeCard = ({ item: pledge }: { item: PledgeWithDetails }) => {
    const isUpdating = updatingPledge === pledge.id;
    const hasDiscount = !!(pledge as any).current_discount;
    const hasReferrals = pledge.referral_codes && pledge.referral_codes.length > 0;

    return (
      <View style={styles.pledgeCard}>
        {/* Header */}
        <View style={styles.cardHeader}>
          <View style={styles.cardTitleContainer}>
            <Text style={styles.apartmentName}>{pledge.floor_plan?.apartment?.name}</Text>
            <Text style={styles.floorPlanName}>{pledge.floor_plan?.name}</Text>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: getStatusColor(pledge.status) }]}>
            <Text style={styles.statusText}>{getStatusText(pledge.status)}</Text>
          </View>
        </View>

        {/* Floor Plan Details */}
        <View style={styles.floorPlanDetails}>
          <View style={styles.detailItem}>
            <Ionicons name='bed-outline' size={16} color='#666' />
            <Text style={styles.detailText}>{pledge.floor_plan?.bedrooms} bed</Text>
          </View>
          <View style={styles.detailItem}>
            <Ionicons name='water-outline' size={16} color='#666' />
            <Text style={styles.detailText}>{pledge.floor_plan?.bathrooms} bath</Text>
          </View>
          <View style={styles.detailItem}>
            <Ionicons name='people-outline' size={16} color='#666' />
            <Text style={styles.detailText}>{(pledge as any).pledge_count || 0} pledges</Text>
          </View>
        </View>

        {/* Rent Information */}
        <View style={styles.rentContainer}>
          {hasDiscount ? (
            <>
              <Text style={styles.discountBadgeText}>
                🎉 {(pledge as any).current_discount.discount_percentage}% Discount Active!
              </Text>
              <View style={styles.rentRow}>
                <Text style={styles.originalRent}>
                  ${pledge.floor_plan?.base_rent.toLocaleString()}
                </Text>
                <Text style={styles.discountedRent}>
                  ${(pledge as any).discounted_rent?.toLocaleString()}/month
                </Text>
              </View>
            </>
          ) : (
            <Text style={styles.baseRent}>
              ${pledge.floor_plan?.base_rent.toLocaleString()}/month
            </Text>
          )}
        </View>

        {/* Progress Bar */}
        {pledge.status === 'active' && renderProgressBar(pledge)}

        {/* Referral Codes */}
        {hasReferrals && (
          <View style={styles.referralSection}>
            <Text style={styles.referralTitle}>🎫 Your Referral Codes</Text>
            {pledge.referral_codes!.slice(0, 2).map(referral => (
              <View key={referral.id} style={styles.referralCodeContainer}>
                <View style={styles.referralCodeBox}>
                  <Text style={styles.referralCode}>{referral.code}</Text>
                </View>
                <TouchableOpacity
                  style={styles.shareButton}
                  onPress={() => handleShareReferralCode(referral.code, pledge)}
                >
                  <Ionicons name='share-outline' size={16} color='#007AFF' />
                  <Text style={styles.shareButtonText}>Share</Text>
                </TouchableOpacity>
              </View>
            ))}
            <Text style={styles.referralInstructions}>
              Share these codes with friends to help them get the discount!
            </Text>
          </View>
        )}

        {/* Pledge Date */}
        <Text style={styles.pledgeDate}>
          Pledged on {new Date(pledge.created_at).toLocaleDateString()}
        </Text>

        {/* Actions */}
        <View style={styles.cardActions}>
          <TouchableOpacity
            style={styles.viewButton}
            onPress={() => navigateToApartment(pledge.floor_plan?.apartment?.id || '')}
          >
            <Ionicons name='eye-outline' size={16} color='#007AFF' />
            <Text style={styles.viewButtonText}>View Details</Text>
          </TouchableOpacity>

          {pledge.status === 'active' && (
            <TouchableOpacity
              style={[styles.cancelButton, isUpdating && styles.cancelButtonDisabled]}
              onPress={() =>
                handleCancelPledge(
                  pledge.id,
                  `${pledge.floor_plan?.name} at ${pledge.floor_plan?.apartment?.name}`
                )
              }
              disabled={isUpdating}
            >
              {isUpdating ? (
                <ActivityIndicator size='small' color='#EF4444' />
              ) : (
                <>
                  <Ionicons name='close-outline' size={16} color='#EF4444' />
                  <Text style={styles.cancelButtonText}>Cancel Pledge</Text>
                </>
              )}
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  };

  const renderEmptyState = () => (
    <View style={styles.emptyState}>
      <Ionicons name='heart-outline' size={64} color='#ccc' />
      <Text style={styles.emptyTitle}>No Pledges Yet</Text>
      <Text style={styles.emptyText}>
        Start browsing apartments to make your first pledge and unlock group discounts!
      </Text>
      <TouchableOpacity
        style={styles.browseButton}
        onPress={() => navigation.navigate('HomeTabs', { screen: 'Apartments' })}
      >
        <Text style={styles.browseButtonText}>Browse Apartments</Text>
      </TouchableOpacity>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size='large' color='#007AFF' />
        <Text style={styles.loadingText}>Loading your pledges...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>My Pledges</Text>
        <Text style={styles.subtitle}>Track your pledges and share referral codes</Text>
      </View>

      {/* Stats */}
      {pledges.length > 0 && (
        <View style={styles.statsContainer}>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>
              {pledges.filter(p => p.status === 'active').length}
            </Text>
            <Text style={styles.statLabel}>Active Pledges</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>
              {pledges.filter(p => (p as any).current_discount).length}
            </Text>
            <Text style={styles.statLabel}>With Discounts</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>
              {pledges.reduce((sum, p) => sum + (p.referral_codes?.length || 0), 0)}
            </Text>
            <Text style={styles.statLabel}>Referral Codes</Text>
          </View>
        </View>
      )}

      {/* Pledges List */}
      <FlatList
        data={pledges}
        renderItem={renderPledgeCard}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.listContainer}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={renderEmptyState}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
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
    backgroundColor: '#fff',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 16,
    color: '#6B7280',
  },
  statsContainer: {
    flexDirection: 'row',
    padding: 20,
    gap: 12,
  },
  statCard: {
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
  statNumber: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#007AFF',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
  },
  listContainer: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  pledgeCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  cardTitleContainer: {
    flex: 1,
    marginRight: 12,
  },
  apartmentName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 4,
  },
  floorPlanName: {
    fontSize: 14,
    color: '#6B7280',
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  statusText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  floorPlanDetails: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 16,
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  detailText: {
    fontSize: 14,
    color: '#374151',
  },
  rentContainer: {
    marginBottom: 16,
  },
  discountBadgeText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#10B981',
    marginBottom: 8,
  },
  rentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  originalRent: {
    fontSize: 16,
    color: '#9CA3AF',
    textDecorationLine: 'line-through',
  },
  discountedRent: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#10B981',
  },
  baseRent: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  progressContainer: {
    marginBottom: 16,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  progressLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#374151',
  },
  progressCount: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#007AFF',
  },
  progressBar: {
    height: 6,
    backgroundColor: '#E5E7EB',
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 4,
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#007AFF',
    borderRadius: 3,
  },
  progressText: {
    fontSize: 12,
    color: '#6B7280',
  },
  referralSection: {
    backgroundColor: '#FFF7ED',
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
  },
  referralTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#EA580C',
    marginBottom: 12,
  },
  referralCodeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  referralCodeBox: {
    flex: 1,
    backgroundColor: '#fff',
    padding: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#FB923C',
    borderStyle: 'dashed',
  },
  referralCode: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#EA580C',
    textAlign: 'center',
  },
  shareButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 6,
    gap: 4,
  },
  shareButtonText: {
    color: '#007AFF',
    fontSize: 12,
    fontWeight: '500',
  },
  referralInstructions: {
    fontSize: 10,
    color: '#92400E',
    fontStyle: 'italic',
  },
  pledgeDate: {
    fontSize: 12,
    color: '#9CA3AF',
    marginBottom: 16,
  },
  cardActions: {
    flexDirection: 'row',
    gap: 12,
  },
  viewButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F3F4F6',
    paddingVertical: 12,
    borderRadius: 8,
    gap: 6,
  },
  viewButtonText: {
    color: '#007AFF',
    fontSize: 14,
    fontWeight: '500',
  },
  cancelButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FEF2F2',
    paddingVertical: 12,
    borderRadius: 8,
    gap: 6,
  },
  cancelButtonDisabled: {
    opacity: 0.5,
  },
  cancelButtonText: {
    color: '#EF4444',
    fontSize: 14,
    fontWeight: '500',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 60,
    paddingHorizontal: 40,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#666',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 16,
    color: '#999',
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 22,
  },
  browseButton: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  browseButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});
