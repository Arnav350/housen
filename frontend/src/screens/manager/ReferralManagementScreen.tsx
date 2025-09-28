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
  TextInput,
  Share,
  Clipboard,
  Dimensions,
  FlatList
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';

import { referralApi, floorPlanApi, ReferralCode, FloorPlan } from '../../services/api';
import { useAuth } from '../../services/AuthContext';

const { width } = Dimensions.get('window');

interface ReferralCodeWithStats extends ReferralCode {
  usage_count?: number;
  conversion_count?: number;
  last_used?: string;
}

interface FloorPlanWithReferrals extends FloorPlan {
  referral_codes: ReferralCodeWithStats[];
}

export function ReferralManagementScreen() {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [floorPlans, setFloorPlans] = useState<FloorPlanWithReferrals[]>([]);
  const [selectedFloorPlan, setSelectedFloorPlan] = useState<FloorPlanWithReferrals | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showCodeValidation, setShowCodeValidation] = useState(false);
  const [validationCode, setValidationCode] = useState('');
  const [validationResult, setValidationResult] = useState<any>(null);

  useFocusEffect(
    React.useCallback(() => {
      loadReferralData();
    }, [])
  );

  const loadReferralData = async () => {
    try {
      setLoading(true);

      // Get all floor plans first
      const floorPlansResponse = await floorPlanApi.getAll();
      const floorPlansWithReferrals: FloorPlanWithReferrals[] = [];

      // For each floor plan, get its referral codes
      for (const floorPlan of floorPlansResponse.floor_plans) {
        try {
          const referralResponse = await referralApi.getByFloorPlan(floorPlan.id);
          floorPlansWithReferrals.push({
            ...floorPlan,
            referral_codes: referralResponse.referral_codes || []
          });
        } catch (error) {
          // If no referral codes found, still include the floor plan
          floorPlansWithReferrals.push({
            ...floorPlan,
            referral_codes: []
          });
        }
      }

      setFloorPlans(floorPlansWithReferrals);
    } catch (error) {
      console.error('Error loading referral data:', error);
      Alert.alert('Error', 'Failed to load referral data. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadReferralData();
    setRefreshing(false);
  };

  const handleValidateCode = async () => {
    if (!validationCode.trim()) {
      Alert.alert('Error', 'Please enter a referral code to validate');
      return;
    }

    try {
      const result = await referralApi.validate(validationCode.trim());
      setValidationResult(result);
    } catch (error: any) {
      console.error('Error validating code:', error);
      Alert.alert('Validation Error', error.message || 'Failed to validate referral code');
    }
  };

  const handleCopyCode = async (code: string) => {
    try {
      await Clipboard.setString(code);
      Alert.alert('Copied', 'Referral code copied to clipboard');
    } catch (error) {
      console.error('Error copying to clipboard:', error);
      Alert.alert('Error', 'Failed to copy referral code');
    }
  };

  const handleShareCode = async (code: string, floorPlan: FloorPlan) => {
    try {
      const message = `Join me at ${floorPlan.apartment?.name} and get a group discount! Use referral code: ${code}`;
      await Share.share({
        message,
        title: 'Housing Referral Code'
      });
    } catch (error) {
      console.error('Error sharing code:', error);
    }
  };

  const getFilteredFloorPlans = () => {
    if (!searchQuery.trim()) {
      return floorPlans;
    }

    const query = searchQuery.toLowerCase();
    return floorPlans.filter(fp =>
      fp.name.toLowerCase().includes(query) ||
      fp.apartment?.name.toLowerCase().includes(query) ||
      fp.referral_codes.some(code => code.code.toLowerCase().includes(query))
    );
  };

  const getTotalReferralCodes = () => {
    return floorPlans.reduce((sum, fp) => sum + fp.referral_codes.length, 0);
  };

  const getActiveReferralCodes = () => {
    return floorPlans.reduce((sum, fp) =>
      sum + fp.referral_codes.filter(code =>
        code.discount_tier && (code.usage_count || 0) < (code.discount_tier.min_pledges || 0)
      ).length, 0);
  };

  const renderFloorPlanCard = (floorPlan: FloorPlanWithReferrals) => {
    const totalCodes = floorPlan.referral_codes.length;
    const activeCodes = floorPlan.referral_codes.filter(code =>
      code.discount_tier && (code.usage_count || 0) < (code.discount_tier.min_pledges || 0)
    ).length;

    return (
      <TouchableOpacity
        key={floorPlan.id}
        style={styles.floorPlanCard}
        onPress={() => setSelectedFloorPlan(selectedFloorPlan?.id === floorPlan.id ? null : floorPlan)}
      >
        <View style={styles.cardHeader}>
          <View style={styles.floorPlanInfo}>
            <Text style={styles.floorPlanName}>{floorPlan.name}</Text>
            <Text style={styles.apartmentName}>{floorPlan.apartment?.name}</Text>
            <View style={styles.detailsRow}>
              <Text style={styles.detailText}>
                {floorPlan.bedrooms} bed • {floorPlan.bathrooms} bath
              </Text>
              <Text style={styles.rentText}>
                ${floorPlan.base_rent.toLocaleString()}/month
              </Text>
            </View>
          </View>
          <Ionicons
            name={selectedFloorPlan?.id === floorPlan.id ? 'chevron-up' : 'chevron-down'}
            size={20}
            color="#666"
          />
        </View>

        <View style={styles.statsContainer}>
          <View style={styles.statItem}>
            <Ionicons name="ticket-outline" size={16} color="#007AFF" />
            <Text style={styles.statText}>{totalCodes} Total Codes</Text>
          </View>
          <View style={styles.statItem}>
            <Ionicons name="checkmark-circle-outline" size={16} color="#10B981" />
            <Text style={styles.statText}>{activeCodes} Active</Text>
          </View>
          <View style={styles.statItem}>
            <Ionicons name="people-outline" size={16} color="#F59E0B" />
            <Text style={styles.statText}>{floorPlan.pledge_count || 0} Pledges</Text>
          </View>
        </View>

        {selectedFloorPlan?.id === floorPlan.id && (
          <View style={styles.expandedContent}>
            {floorPlan.referral_codes.length > 0 ? (
              <View style={styles.referralCodesContainer}>
                <Text style={styles.referralCodesTitle}>Referral Codes</Text>
                {floorPlan.referral_codes.map((code) => (
                  <View key={code.id} style={styles.codeCard}>
                    <View style={styles.codeHeader}>
                      <View style={styles.codeInfo}>
                        <Text style={styles.codeText}>{code.code}</Text>
                        <Text style={styles.codeDiscount}>
                          {code.discount_tier?.discount_percentage}% discount at {code.discount_tier?.min_pledges} pledges
                        </Text>
                        <Text style={styles.codeDate}>
                          Generated: {new Date(code.generated_at).toLocaleDateString()}
                        </Text>
                      </View>
                      <View style={styles.codeActions}>
                        <TouchableOpacity
                          style={styles.actionButton}
                          onPress={() => handleCopyCode(code.code)}
                        >
                          <Ionicons name="copy-outline" size={18} color="#007AFF" />
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.actionButton}
                          onPress={() => handleShareCode(code.code, floorPlan)}
                        >
                          <Ionicons name="share-outline" size={18} color="#10B981" />
                        </TouchableOpacity>
                      </View>
                    </View>

                    {/* Code Usage Stats */}
                    <View style={styles.codeStats}>
                      <View style={styles.codeStat}>
                        <Text style={styles.codeStatValue}>{code.usage_count || 0}</Text>
                        <Text style={styles.codeStatLabel}>Uses</Text>
                      </View>
                      <View style={styles.codeStat}>
                        <Text style={styles.codeStatValue}>{code.conversion_count || 0}</Text>
                        <Text style={styles.codeStatLabel}>Conversions</Text>
                      </View>
                      {code.last_used && (
                        <View style={styles.codeStat}>
                          <Text style={styles.codeStatValue}>
                            {new Date(code.last_used).toLocaleDateString()}
                          </Text>
                          <Text style={styles.codeStatLabel}>Last Used</Text>
                        </View>
                      )}
                    </View>
                  </View>
                ))}
              </View>
            ) : (
              <View style={styles.noCodesContainer}>
                <Ionicons name="ticket-outline" size={32} color="#ccc" />
                <Text style={styles.noCodesText}>No referral codes generated yet</Text>
                <Text style={styles.noCodesSubtext}>
                  Codes are automatically generated when discount tiers are unlocked
                </Text>
              </View>
            )}
          </View>
        )}
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={styles.loadingText}>Loading referral data...</Text>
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
          <Text style={styles.headerTitle}>Referral Management</Text>
          <Text style={styles.headerSubtitle}>
            Monitor and manage referral codes across all properties
          </Text>
        </View>

        {/* Summary Stats */}
        <View style={styles.summarySection}>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryNumber}>{getTotalReferralCodes()}</Text>
            <Text style={styles.summaryLabel}>Total Codes</Text>
          </View>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryNumber}>{getActiveReferralCodes()}</Text>
            <Text style={styles.summaryLabel}>Active Codes</Text>
          </View>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryNumber}>{floorPlans.length}</Text>
            <Text style={styles.summaryLabel}>Floor Plans</Text>
          </View>
        </View>

        {/* Code Validation */}
        <View style={styles.validationSection}>
          <TouchableOpacity
            style={styles.validationToggle}
            onPress={() => setShowCodeValidation(!showCodeValidation)}
          >
            <Text style={styles.validationToggleText}>Validate Referral Code</Text>
            <Ionicons
              name={showCodeValidation ? 'chevron-up' : 'chevron-down'}
              size={20}
              color="#007AFF"
            />
          </TouchableOpacity>

          {showCodeValidation && (
            <View style={styles.validationContainer}>
              <View style={styles.validationInputContainer}>
                <TextInput
                  style={styles.validationInput}
                  placeholder="Enter referral code"
                  placeholderTextColor="#9CA3AF"
                  value={validationCode}
                  onChangeText={setValidationCode}
                  autoCapitalize="characters"
                />
                <TouchableOpacity
                  style={styles.validateButton}
                  onPress={handleValidateCode}
                >
                  <Text style={styles.validateButtonText}>Validate</Text>
                </TouchableOpacity>
              </View>

              {validationResult && (
                <View style={[
                  styles.validationResult,
                  { backgroundColor: validationResult.valid ? '#F0FDF4' : '#FEF2F2' }
                ]}>
                  <View style={styles.validationResultHeader}>
                    <Ionicons
                      name={validationResult.valid ? 'checkmark-circle' : 'close-circle'}
                      size={20}
                      color={validationResult.valid ? '#10B981' : '#EF4444'}
                    />
                    <Text style={[
                      styles.validationResultTitle,
                      { color: validationResult.valid ? '#065F46' : '#991B1B' }
                    ]}>
                      {validationResult.valid ? 'Valid Code' : 'Invalid Code'}
                    </Text>
                  </View>
                  <Text style={[
                    styles.validationResultMessage,
                    { color: validationResult.valid ? '#047857' : '#DC2626' }
                  ]}>
                    {validationResult.message}
                  </Text>
                  {validationResult.valid && validationResult.floor_plan && (
                    <View style={styles.validationResultDetails}>
                      <Text style={styles.validationResultFloorPlan}>
                        {validationResult.floor_plan.apartment?.name} - {validationResult.floor_plan.name}
                      </Text>
                      {validationResult.discount && (
                        <Text style={styles.validationResultDiscount}>
                          {validationResult.discount.discount_percentage}% discount available
                        </Text>
                      )}
                    </View>
                  )}
                </View>
              )}
            </View>
          )}
        </View>

        {/* Search */}
        <View style={styles.searchSection}>
          <View style={styles.searchBar}>
            <Ionicons name="search" size={20} color="#666" style={styles.searchIcon} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search floor plans or codes..."
              placeholderTextColor="#999"
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity
                onPress={() => setSearchQuery('')}
                style={styles.clearButton}
              >
                <Ionicons name="close-circle" size={20} color="#666" />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Floor Plans List */}
        <View style={styles.floorPlansSection}>
          {getFilteredFloorPlans().length > 0 ? (
            <>
              <Text style={styles.sectionTitle}>Floor Plans & Referral Codes</Text>
              {getFilteredFloorPlans().map(renderFloorPlanCard)}
            </>
          ) : (
            <View style={styles.emptyState}>
              {searchQuery ? (
                <>
                  <Ionicons name="search-outline" size={64} color="#ccc" />
                  <Text style={styles.emptyTitle}>No Results Found</Text>
                  <Text style={styles.emptyText}>
                    Try adjusting your search terms
                  </Text>
                </>
              ) : (
                <>
                  <Ionicons name="ticket-outline" size={64} color="#ccc" />
                  <Text style={styles.emptyTitle}>No Floor Plans Found</Text>
                  <Text style={styles.emptyText}>
                    Floor plans with referral codes will appear here
                  </Text>
                </>
              )}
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
  summarySection: {
    flexDirection: 'row',
    padding: 20,
    gap: 12,
  },
  summaryCard: {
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
  summaryNumber: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#007AFF',
    marginBottom: 4,
  },
  summaryLabel: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
  },
  validationSection: {
    backgroundColor: '#fff',
    marginHorizontal: 20,
    marginBottom: 20,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  validationToggle: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
  },
  validationToggleText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
  },
  validationContainer: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  validationInputContainer: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  validationInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    backgroundColor: '#fff',
  },
  validateButton: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
    justifyContent: 'center',
  },
  validateButtonText: {
    color: '#fff',
    fontWeight: '600',
  },
  validationResult: {
    padding: 16,
    borderRadius: 8,
    borderWidth: 1,
  },
  validationResultHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  validationResultTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  validationResultMessage: {
    fontSize: 14,
    marginBottom: 8,
  },
  validationResultDetails: {
    marginTop: 8,
  },
  validationResultFloorPlan: {
    fontSize: 14,
    fontWeight: '500',
    color: '#374151',
    marginBottom: 2,
  },
  validationResultDiscount: {
    fontSize: 14,
    color: '#10B981',
    fontWeight: '500',
  },
  searchSection: {
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  searchIcon: {
    marginRight: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: '#333',
  },
  clearButton: {
    marginLeft: 8,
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
    borderRadius: 12,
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
    alignItems: 'center',
    marginBottom: 16,
  },
  floorPlanInfo: {
    flex: 1,
  },
  floorPlanName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 4,
  },
  apartmentName: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 8,
  },
  detailsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  detailText: {
    fontSize: 14,
    color: '#374151',
  },
  rentText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#007AFF',
  },
  statsContainer: {
    flexDirection: 'row',
    gap: 16,
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statText: {
    fontSize: 14,
    color: '#374151',
  },
  expandedContent: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  referralCodesContainer: {
    gap: 12,
  },
  referralCodesTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 8,
  },
  codeCard: {
    backgroundColor: '#F9FAFB',
    borderRadius: 8,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  codeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  codeInfo: {
    flex: 1,
  },
  codeText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 4,
    fontFamily: 'monospace',
  },
  codeDiscount: {
    fontSize: 14,
    color: '#10B981',
    fontWeight: '500',
    marginBottom: 2,
  },
  codeDate: {
    fontSize: 12,
    color: '#9CA3AF',
  },
  codeActions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  codeStats: {
    flexDirection: 'row',
    gap: 20,
  },
  codeStat: {
    alignItems: 'center',
  },
  codeStatValue: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 2,
  },
  codeStatLabel: {
    fontSize: 11,
    color: '#9CA3AF',
  },
  noCodesContainer: {
    alignItems: 'center',
    padding: 20,
  },
  noCodesText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#666',
    marginTop: 12,
    marginBottom: 4,
  },
  noCodesSubtext: {
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
  },
  emptyState: {
    alignItems: 'center',
    padding: 40,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#666',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
  },
});