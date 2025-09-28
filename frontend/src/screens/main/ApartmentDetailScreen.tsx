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
  Share
} from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { RouteProp } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';

import {
  apartmentApi,
  pledgeApi,
  referralApi,
  Apartment,
  FloorPlan,
  Pledge,
  ReferralCode
} from '../../services/api';
import { useAuth } from '../../services/AuthContext';
import { MainStackParamList } from '../../navigation/MainNavigator';

type ApartmentDetailRouteProp = RouteProp<MainStackParamList, 'ApartmentDetail'>;
type ApartmentDetailNavigationProp = StackNavigationProp<MainStackParamList, 'ApartmentDetail'>;

export function ApartmentDetailScreen() {
  const route = useRoute<ApartmentDetailRouteProp>();
  const navigation = useNavigation<ApartmentDetailNavigationProp>();
  const { profile } = useAuth();
  const { apartmentId } = route.params;

  const [apartment, setApartment] = useState<Apartment | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [pledging, setPledging] = useState<string | null>(null);
  const [userPledges, setUserPledges] = useState<Pledge[]>([]);
  const [referralCodes, setReferralCodes] = useState<{ [floorPlanId: string]: ReferralCode[] }>({});

  useEffect(() => {
    loadApartmentDetails();
    loadUserPledges();
  }, [apartmentId]);

  const loadApartmentDetails = async () => {
    try {
      setLoading(true);
      const apartmentData = await apartmentApi.getById(apartmentId);
      setApartment(apartmentData);

      // Load referral codes for floor plans with discounts
      if (apartmentData.floor_plans) {
        const referralData: { [floorPlanId: string]: ReferralCode[] } = {};

        for (const floorPlan of apartmentData.floor_plans) {
          if (floorPlan.current_discount) {
            try {
              const response = await referralApi.getByFloorPlan(floorPlan.id);
              referralData[floorPlan.id] = response.referral_codes;
            } catch (error) {
              console.log('No referral codes for floor plan:', floorPlan.id);
            }
          }
        }

        setReferralCodes(referralData);
      }
    } catch (error) {
      console.error('Error loading apartment details:', error);
      Alert.alert('Error', 'Failed to load apartment details. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const loadUserPledges = async () => {
    try {
      const response = await pledgeApi.getMy();
      setUserPledges(response.pledges);
    } catch (error) {
      console.error('Error loading user pledges:', error);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([loadApartmentDetails(), loadUserPledges()]);
    setRefreshing(false);
  };

  const handlePledge = async (floorPlanId: string) => {
    if (!profile) {
      Alert.alert('Authentication Required', 'Please sign in to make a pledge.');
      return;
    }

    // Check if user already has a pledge for this floor plan
    const existingPledge = userPledges.find(
      pledge => pledge.floor_plan_id === floorPlanId && pledge.status === 'active'
    );

    if (existingPledge) {
      Alert.alert('Already Pledged', 'You already have an active pledge for this floor plan.');
      return;
    }

    setPledging(floorPlanId);

    try {
      const response = await pledgeApi.create(floorPlanId);

      // Show success message with any newly unlocked discounts
      let message = 'Your pledge has been successfully created!';

      if (response.newly_unlocked_tiers.length > 0) {
        message += `\n\n🎉 Great news! Your pledge helped unlock new discounts:`;
        response.newly_unlocked_tiers.forEach(tier => {
          message += `\n• ${tier.discount_percentage}% off rent!`;
        });
      }

      if (response.generated_referral_codes.length > 0) {
        message += `\n\nReferral codes have been generated. Check the apartment details for sharing!`;
      }

      Alert.alert('Pledge Created!', message);

      // Refresh data to show updated counts and discounts
      await Promise.all([loadApartmentDetails(), loadUserPledges()]);

    } catch (error: any) {
      console.error('Error creating pledge:', error);
      Alert.alert('Pledge Failed', error.message || 'Failed to create pledge. Please try again.');
    } finally {
      setPledging(null);
    }
  };

  const handleShareReferralCode = async (code: string, floorPlan: FloorPlan) => {
    try {
      const discount = floorPlan.current_discount;
      const discountText = discount ? `${discount.discount_percentage}% off` : 'discount available';

      const message = `🏠 Great news! I found an amazing deal at ${apartment?.name}!\n\n` +
        `${floorPlan.name} - ${discountText}\n` +
        `Use code: ${code}\n\n` +
        `Join me in pledging to unlock group discounts! 🎉`;

      await Share.share({
        message,
        title: 'Student Housing Deal!'
      });
    } catch (error) {
      console.error('Error sharing:', error);
    }
  };

  const renderProgressBar = (floorPlan: FloorPlan) => {
    if (!floorPlan.next_tier) {
      return (
        <View style={styles.progressComplete}>
          <Ionicons name="checkmark-circle" size={20} color="#10B981" />
          <Text style={styles.progressCompleteText}>All discount tiers unlocked!</Text>
        </View>
      );
    }

    const progress = (floorPlan.pledge_count || 0) / floorPlan.next_tier.min_pledges;
    const percentage = Math.min(progress * 100, 100);

    return (
      <View style={styles.progressContainer}>
        <View style={styles.progressHeader}>
          <Text style={styles.progressLabel}>
            Progress to {floorPlan.next_tier.discount_percentage}% discount
          </Text>
          <Text style={styles.progressCount}>
            {floorPlan.pledge_count || 0}/{floorPlan.next_tier.min_pledges}
          </Text>
        </View>
        <View style={styles.progressBar}>
          <View style={[styles.progressFill, { width: `${percentage}%` }]} />
        </View>
        <Text style={styles.progressText}>
          {floorPlan.next_tier.min_pledges - (floorPlan.pledge_count || 0)} more pledges needed
        </Text>
      </View>
    );
  };

  const renderFloorPlanCard = (floorPlan: FloorPlan) => {
    const hasCurrentDiscount = !!floorPlan.current_discount;
    const userHasPledge = userPledges.some(
      pledge => pledge.floor_plan_id === floorPlan.id && pledge.status === 'active'
    );
    const isPledging = pledging === floorPlan.id;
    const floorPlanReferrals = referralCodes[floorPlan.id] || [];

    return (
      <View key={floorPlan.id} style={styles.floorPlanCard}>
        {/* Floor Plan Header */}
        <View style={styles.floorPlanHeader}>
          <Text style={styles.floorPlanName}>{floorPlan.name}</Text>
          {hasCurrentDiscount && (
            <View style={styles.discountBadge}>
              <Ionicons name="pricetag" size={14} color="#fff" />
              <Text style={styles.discountText}>
                {floorPlan.current_discount?.discount_percentage}% OFF
              </Text>
            </View>
          )}
        </View>

        {/* Floor Plan Details */}
        <View style={styles.floorPlanDetails}>
          <View style={styles.detailRow}>
            <View style={styles.detailItem}>
              <Ionicons name="bed-outline" size={16} color="#666" />
              <Text style={styles.detailText}>{floorPlan.bedrooms} bed</Text>
            </View>
            <View style={styles.detailItem}>
              <Ionicons name="water-outline" size={16} color="#666" />
              <Text style={styles.detailText}>{floorPlan.bathrooms} bath</Text>
            </View>
            <View style={styles.detailItem}>
              <Ionicons name="people-outline" size={16} color="#666" />
              <Text style={styles.detailText}>{floorPlan.pledge_count || 0} pledges</Text>
            </View>
          </View>
        </View>

        {/* Rent Information */}
        <View style={styles.rentContainer}>
          {hasCurrentDiscount ? (
            <>
              <Text style={styles.originalRent}>${floorPlan.base_rent.toLocaleString()}</Text>
              <Text style={styles.discountedRent}>
                ${floorPlan.discounted_rent?.toLocaleString()}/month
              </Text>
              <Text style={styles.savingsText}>
                Save ${(floorPlan.base_rent - (floorPlan.discounted_rent || 0)).toLocaleString()}/month
              </Text>
            </>
          ) : (
            <Text style={styles.baseRent}>${floorPlan.base_rent.toLocaleString()}/month</Text>
          )}
        </View>

        {/* Progress Bar */}
        {renderProgressBar(floorPlan)}

        {/* Referral Codes */}
        {floorPlanReferrals.length > 0 && (
          <View style={styles.referralSection}>
            <Text style={styles.referralTitle}>🎉 Discount Code Available!</Text>
            {floorPlanReferrals.slice(0, 1).map(referral => (
              <View key={referral.id} style={styles.referralCodeContainer}>
                <View style={styles.referralCodeBox}>
                  <Text style={styles.referralCode}>{referral.code}</Text>
                </View>
                <TouchableOpacity
                  style={styles.shareButton}
                  onPress={() => handleShareReferralCode(referral.code, floorPlan)}
                >
                  <Ionicons name="share-outline" size={16} color="#007AFF" />
                  <Text style={styles.shareButtonText}>Share</Text>
                </TouchableOpacity>
              </View>
            ))}
            <Text style={styles.referralInstructions}>
              Share this code with friends to help them get the discount!
            </Text>
          </View>
        )}

        {/* Pledge Button */}
        <TouchableOpacity
          style={[
            styles.pledgeButton,
            userHasPledge && styles.pledgeButtonAlready,
            isPledging && styles.pledgeButtonLoading
          ]}
          onPress={() => handlePledge(floorPlan.id)}
          disabled={userHasPledge || isPledging}
        >
          {isPledging ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <>
              <Ionicons
                name={userHasPledge ? "checkmark-circle" : "heart-outline"}
                size={20}
                color={userHasPledge ? "#10B981" : "#fff"}
              />
              <Text style={[
                styles.pledgeButtonText,
                userHasPledge && styles.pledgeButtonTextAlready
              ]}>
                {userHasPledge ? 'Already Pledged' : 'Pledge Interest'}
              </Text>
            </>
          )}
        </TouchableOpacity>
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={styles.loadingText}>Loading apartment details...</Text>
      </View>
    );
  }

  if (!apartment) {
    return (
      <View style={styles.errorContainer}>
        <Ionicons name="home-outline" size={64} color="#ccc" />
        <Text style={styles.errorTitle}>Apartment Not Found</Text>
        <Text style={styles.errorText}>The apartment you're looking for doesn't exist.</Text>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.backButtonText}>Go Back</Text>
        </TouchableOpacity>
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
      {/* Apartment Header */}
      <View style={styles.apartmentHeader}>
        <Text style={styles.apartmentName}>{apartment.name}</Text>
        <Text style={styles.apartmentAddress}>{apartment.address}</Text>

        <View style={styles.apartmentStats}>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{apartment.floor_plans?.length || 0}</Text>
            <Text style={styles.statLabel}>Floor Plans</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>
              {apartment.floor_plans?.reduce((sum, fp) => sum + (fp.pledge_count || 0), 0) || 0}
            </Text>
            <Text style={styles.statLabel}>Total Pledges</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>
              {apartment.floor_plans?.filter(fp => fp.current_discount).length || 0}
            </Text>
            <Text style={styles.statLabel}>Active Discounts</Text>
          </View>
        </View>
      </View>

      {/* Floor Plans */}
      <View style={styles.floorPlansSection}>
        <Text style={styles.sectionTitle}>Available Floor Plans</Text>
        {apartment.floor_plans?.map(renderFloorPlanCard)}
      </View>

      {/* Info Section */}
      <View style={styles.infoSection}>
        <Text style={styles.infoTitle}>How Group Discounts Work</Text>
        <View style={styles.infoStep}>
          <Ionicons name="heart" size={20} color="#007AFF" />
          <Text style={styles.infoText}>
            Pledge your interest in a floor plan (free and non-binding)
          </Text>
        </View>
        <View style={styles.infoStep}>
          <Ionicons name="people" size={20} color="#007AFF" />
          <Text style={styles.infoText}>
            When enough students pledge, group discounts are unlocked
          </Text>
        </View>
        <View style={styles.infoStep}>
          <Ionicons name="pricetag" size={20} color="#007AFF" />
          <Text style={styles.infoText}>
            Get referral codes to share with friends and apply for the discount
          </Text>
        </View>
      </View>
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
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
    backgroundColor: '#f8f9fa',
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#666',
    marginTop: 16,
    marginBottom: 8,
  },
  errorText: {
    fontSize: 16,
    color: '#999',
    textAlign: 'center',
    marginBottom: 24,
  },
  backButton: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  backButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  apartmentHeader: {
    backgroundColor: '#fff',
    padding: 20,
    marginBottom: 16,
  },
  apartmentName: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 8,
  },
  apartmentAddress: {
    fontSize: 16,
    color: '#6B7280',
    marginBottom: 20,
  },
  apartmentStats: {
    flexDirection: 'row',
    gap: 12,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#f8f9fa',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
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
  floorPlansSection: {
    paddingHorizontal: 20,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 16,
  },
  floorPlanCard: {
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
  floorPlanHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  floorPlanName: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1F2937',
    flex: 1,
  },
  discountBadge: {
    backgroundColor: '#10B981',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    gap: 4,
  },
  discountText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  floorPlanDetails: {
    marginBottom: 16,
  },
  detailRow: {
    flexDirection: 'row',
    gap: 20,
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
    marginBottom: 20,
  },
  originalRent: {
    fontSize: 16,
    color: '#9CA3AF',
    textDecorationLine: 'line-through',
  },
  discountedRent: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#10B981',
    marginVertical: 4,
  },
  savingsText: {
    fontSize: 14,
    color: '#10B981',
    fontWeight: '500',
  },
  baseRent: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  progressContainer: {
    marginBottom: 20,
  },
  progressComplete: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDF4',
    padding: 12,
    borderRadius: 8,
    marginBottom: 20,
    gap: 8,
  },
  progressCompleteText: {
    color: '#10B981',
    fontSize: 14,
    fontWeight: '500',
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
    height: 8,
    backgroundColor: '#E5E7EB',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 8,
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#007AFF',
    borderRadius: 4,
  },
  progressText: {
    fontSize: 12,
    color: '#6B7280',
  },
  referralSection: {
    backgroundColor: '#FFF7ED',
    padding: 16,
    borderRadius: 12,
    marginBottom: 20,
  },
  referralTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#EA580C',
    marginBottom: 12,
  },
  referralCodeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 8,
  },
  referralCodeBox: {
    flex: 1,
    backgroundColor: '#fff',
    padding: 12,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#FB923C',
    borderStyle: 'dashed',
  },
  referralCode: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#EA580C',
    textAlign: 'center',
  },
  shareButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    gap: 4,
  },
  shareButtonText: {
    color: '#007AFF',
    fontSize: 14,
    fontWeight: '500',
  },
  referralInstructions: {
    fontSize: 12,
    color: '#92400E',
    fontStyle: 'italic',
  },
  pledgeButton: {
    backgroundColor: '#007AFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 12,
    gap: 8,
  },
  pledgeButtonAlready: {
    backgroundColor: '#F3F4F6',
    borderWidth: 2,
    borderColor: '#10B981',
  },
  pledgeButtonLoading: {
    backgroundColor: '#9CA3AF',
  },
  pledgeButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  pledgeButtonTextAlready: {
    color: '#10B981',
  },
  infoSection: {
    backgroundColor: '#fff',
    margin: 20,
    padding: 20,
    borderRadius: 16,
  },
  infoTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 16,
  },
  infoStep: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
    gap: 12,
  },
  infoText: {
    flex: 1,
    fontSize: 14,
    color: '#374151',
    lineHeight: 20,
  },
});