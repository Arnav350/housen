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
  Modal,
  Dimensions
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useForm, Controller } from 'react-hook-form';

import { floorPlanApi, apartmentApi, FloorPlan, Apartment, DiscountTier } from '../../services/api';
import { useAuth } from '../../services/AuthContext';

const { width } = Dimensions.get('window');

interface FloorPlanFormData {
  apartment_id: string;
  name: string;
  base_rent: string;
  bedrooms: string;
  bathrooms: string;
}

interface DiscountTierFormData {
  min_pledges: string;
  discount_percentage: string;
}

export function FloorPlanManagementScreen() {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [floorPlans, setFloorPlans] = useState<FloorPlan[]>([]);
  const [apartments, setApartments] = useState<Apartment[]>([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showDiscountModal, setShowDiscountModal] = useState(false);
  const [selectedFloorPlan, setSelectedFloorPlan] = useState<FloorPlan | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const floorPlanForm = useForm<FloorPlanFormData>({
    defaultValues: {
      apartment_id: '',
      name: '',
      base_rent: '',
      bedrooms: '',
      bathrooms: ''
    }
  });

  const discountForm = useForm<DiscountTierFormData>({
    defaultValues: {
      min_pledges: '',
      discount_percentage: ''
    }
  });

  useFocusEffect(
    React.useCallback(() => {
      loadData();
    }, [])
  );

  const loadData = async () => {
    try {
      setLoading(true);
      const [floorPlansResponse, apartmentsResponse] = await Promise.all([
        floorPlanApi.getAll(),
        apartmentApi.getAll()
      ]);

      setFloorPlans(floorPlansResponse.floor_plans);
      setApartments(apartmentsResponse.apartments);
    } catch (error) {
      console.error('Error loading data:', error);
      Alert.alert('Error', 'Failed to load data. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const handleCreateFloorPlan = () => {
    floorPlanForm.reset({
      apartment_id: '',
      name: '',
      base_rent: '',
      bedrooms: '',
      bathrooms: ''
    });
    setShowCreateModal(true);
  };

  const handleAddDiscountTier = (floorPlan: FloorPlan) => {
    setSelectedFloorPlan(floorPlan);
    discountForm.reset({
      min_pledges: '',
      discount_percentage: ''
    });
    setShowDiscountModal(true);
  };

  const onSubmitFloorPlan = async (data: FloorPlanFormData) => {
    if (!data.apartment_id || !data.name.trim() || !data.base_rent || !data.bedrooms || !data.bathrooms) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    setSubmitting(true);
    try {
      await floorPlanApi.create({
        apartment_id: data.apartment_id,
        name: data.name.trim(),
        base_rent: parseFloat(data.base_rent),
        bedrooms: parseInt(data.bedrooms),
        bathrooms: parseFloat(data.bathrooms)
      });

      Alert.alert('Success', 'Floor plan created successfully');
      setShowCreateModal(false);
      floorPlanForm.reset();
      await loadData();
    } catch (error: any) {
      console.error('Error creating floor plan:', error);
      Alert.alert('Error', error.message || 'Failed to create floor plan');
    } finally {
      setSubmitting(false);
    }
  };

  const onSubmitDiscountTier = async (data: DiscountTierFormData) => {
    if (!data.min_pledges || !data.discount_percentage || !selectedFloorPlan) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    const minPledges = parseInt(data.min_pledges);
    const discountPercentage = parseFloat(data.discount_percentage);

    if (minPledges <= 0) {
      Alert.alert('Error', 'Minimum pledges must be greater than 0');
      return;
    }

    if (discountPercentage <= 0 || discountPercentage >= 100) {
      Alert.alert('Error', 'Discount percentage must be between 0 and 100');
      return;
    }

    setSubmitting(true);
    try {
      await floorPlanApi.addDiscountTier(selectedFloorPlan.id, {
        min_pledges: minPledges,
        discount_percentage: discountPercentage
      });

      Alert.alert('Success', 'Discount tier added successfully');
      setShowDiscountModal(false);
      discountForm.reset();
      setSelectedFloorPlan(null);
      await loadData();
    } catch (error: any) {
      console.error('Error adding discount tier:', error);
      Alert.alert('Error', error.message || 'Failed to add discount tier');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCloseCreateModal = () => {
    setShowCreateModal(false);
    floorPlanForm.reset();
  };

  const handleCloseDiscountModal = () => {
    setShowDiscountModal(false);
    discountForm.reset();
    setSelectedFloorPlan(null);
  };

  const getFloorPlanStats = (floorPlan: FloorPlan) => {
    const pledgeCount = floorPlan.pledge_count || 0;
    const hasActiveDiscount = !!floorPlan.current_discount;
    const discountTierCount = floorPlan.discount_tiers?.length || 0;

    return { pledgeCount, hasActiveDiscount, discountTierCount };
  };

  const renderProgressBar = (floorPlan: FloorPlan) => {
    if (!floorPlan.discount_tiers || floorPlan.discount_tiers.length === 0) {
      return null;
    }

    const currentPledges = floorPlan.pledge_count || 0;
    const nextTier = floorPlan.next_tier;

    if (!nextTier) {
      return (
        <View style={styles.progressContainer}>
          <Text style={styles.progressText}>All discount tiers unlocked!</Text>
        </View>
      );
    }

    const progress = Math.min(currentPledges / nextTier.min_pledges, 1);
    const remaining = Math.max(nextTier.min_pledges - currentPledges, 0);

    return (
      <View style={styles.progressContainer}>
        <View style={styles.progressHeader}>
          <Text style={styles.progressText}>
            {currentPledges}/{nextTier.min_pledges} pledges for {nextTier.discount_percentage}% discount
          </Text>
          <Text style={styles.remainingText}>
            {remaining} more needed
          </Text>
        </View>
        <View style={styles.progressBarContainer}>
          <View style={[styles.progressBar, { width: `${progress * 100}%` }]} />
        </View>
      </View>
    );
  };

  const renderFloorPlanCard = (floorPlan: FloorPlan) => {
    const stats = getFloorPlanStats(floorPlan);
    const apartment = apartments.find(apt => apt.id === floorPlan.apartment_id);

    return (
      <View key={floorPlan.id} style={styles.floorPlanCard}>
        <View style={styles.cardHeader}>
          <View style={styles.floorPlanInfo}>
            <Text style={styles.floorPlanName}>{floorPlan.name}</Text>
            <Text style={styles.apartmentName}>{apartment?.name}</Text>
            <View style={styles.detailsRow}>
              <Text style={styles.detailText}>
                {floorPlan.bedrooms} bed • {floorPlan.bathrooms} bath
              </Text>
              <Text style={styles.rentText}>
                ${floorPlan.base_rent.toLocaleString()}/month
              </Text>
            </View>
          </View>

          {stats.hasActiveDiscount && (
            <View style={styles.activeDiscountBadge}>
              <Text style={styles.badgeText}>Active Discount</Text>
            </View>
          )}
        </View>

        <View style={styles.statsContainer}>
          <View style={styles.statItem}>
            <Ionicons name="people-outline" size={16} color="#007AFF" />
            <Text style={styles.statText}>{stats.pledgeCount} Pledges</Text>
          </View>
          <View style={styles.statItem}>
            <Ionicons name="pricetag-outline" size={16} color="#10B981" />
            <Text style={styles.statText}>{stats.discountTierCount} Discount Tiers</Text>
          </View>
        </View>

        {floorPlan.current_discount && (
          <View style={styles.currentDiscountContainer}>
            <Text style={styles.currentDiscountText}>
              Current Discount: {floorPlan.current_discount.discount_percentage}%
            </Text>
            <Text style={styles.discountedRentText}>
              ${(floorPlan.discounted_rent || floorPlan.base_rent).toLocaleString()}/month
            </Text>
          </View>
        )}

        {renderProgressBar(floorPlan)}

        {/* Discount Tiers */}
        {floorPlan.discount_tiers && floorPlan.discount_tiers.length > 0 && (
          <View style={styles.tiersContainer}>
            <Text style={styles.tiersTitle}>Discount Tiers</Text>
            {floorPlan.discount_tiers
              .sort((a, b) => a.min_pledges - b.min_pledges)
              .map((tier) => (
                <View
                  key={tier.id}
                  style={[
                    styles.tierItem,
                    floorPlan.current_discount?.id === tier.id && styles.activeTier
                  ]}
                >
                  <Text style={styles.tierText}>
                    {tier.min_pledges} pledges → {tier.discount_percentage}% off
                  </Text>
                  {floorPlan.current_discount?.id === tier.id && (
                    <Ionicons name="checkmark-circle" size={16} color="#10B981" />
                  )}
                </View>
              ))}
          </View>
        )}

        <View style={styles.cardActions}>
          <TouchableOpacity
            style={styles.addTierButton}
            onPress={() => handleAddDiscountTier(floorPlan)}
          >
            <Ionicons name="add" size={16} color="#007AFF" />
            <Text style={styles.addTierText}>Add Discount Tier</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={styles.loadingText}>Loading floor plans...</Text>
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
          <Text style={styles.headerTitle}>Floor Plan Management</Text>
          <Text style={styles.headerSubtitle}>
            Manage floor plans and configure discount tiers
          </Text>
        </View>

        {/* Summary Stats */}
        <View style={styles.summarySection}>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryNumber}>{floorPlans.length}</Text>
            <Text style={styles.summaryLabel}>Floor Plans</Text>
          </View>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryNumber}>
              {floorPlans.reduce((sum, fp) => sum + (fp.pledge_count || 0), 0)}
            </Text>
            <Text style={styles.summaryLabel}>Total Pledges</Text>
          </View>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryNumber}>
              {floorPlans.filter(fp => fp.current_discount).length}
            </Text>
            <Text style={styles.summaryLabel}>Active Discounts</Text>
          </View>
        </View>

        {/* Create Button */}
        <View style={styles.createSection}>
          <TouchableOpacity
            style={styles.createButton}
            onPress={handleCreateFloorPlan}
          >
            <Ionicons name="add" size={24} color="#fff" />
            <Text style={styles.createButtonText}>Add New Floor Plan</Text>
          </TouchableOpacity>
        </View>

        {/* Floor Plans List */}
        <View style={styles.floorPlansSection}>
          {floorPlans.length > 0 ? (
            <>
              <Text style={styles.sectionTitle}>Floor Plans</Text>
              {floorPlans.map(renderFloorPlanCard)}
            </>
          ) : (
            <View style={styles.emptyState}>
              <Ionicons name="layers-outline" size={64} color="#ccc" />
              <Text style={styles.emptyTitle}>No Floor Plans Yet</Text>
              <Text style={styles.emptyText}>
                Start by adding floor plans to your apartments
              </Text>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Create Floor Plan Modal */}
      <Modal
        visible={showCreateModal}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={handleCloseCreateModal}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <TouchableOpacity
              style={styles.modalCloseButton}
              onPress={handleCloseCreateModal}
            >
              <Ionicons name="close" size={24} color="#666" />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Add New Floor Plan</Text>
            <View style={styles.modalCloseButton} />
          </View>

          <ScrollView style={styles.modalContent}>
            <View style={styles.formContainer}>
              {/* Apartment Selection */}
              <View style={styles.fieldContainer}>
                <Text style={styles.fieldLabel}>Apartment *</Text>
                <Controller
                  control={floorPlanForm.control}
                  name="apartment_id"
                  rules={{ required: 'Please select an apartment' }}
                  render={({ field: { onChange, value } }) => (
                    <View style={styles.pickerContainer}>
                      {apartments.map((apartment) => (
                        <TouchableOpacity
                          key={apartment.id}
                          style={[
                            styles.pickerOption,
                            value === apartment.id && styles.pickerOptionSelected
                          ]}
                          onPress={() => onChange(apartment.id)}
                        >
                          <Text style={[
                            styles.pickerOptionText,
                            value === apartment.id && styles.pickerOptionTextSelected
                          ]}>
                            {apartment.name}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}
                />
                {floorPlanForm.formState.errors.apartment_id && (
                  <Text style={styles.errorText}>
                    {floorPlanForm.formState.errors.apartment_id.message}
                  </Text>
                )}
              </View>

              {/* Name Field */}
              <View style={styles.fieldContainer}>
                <Text style={styles.fieldLabel}>Floor Plan Name *</Text>
                <Controller
                  control={floorPlanForm.control}
                  name="name"
                  rules={{
                    required: 'Floor plan name is required',
                    minLength: {
                      value: 2,
                      message: 'Name must be at least 2 characters'
                    }
                  }}
                  render={({ field: { onChange, onBlur, value } }) => (
                    <TextInput
                      style={[styles.input, floorPlanForm.formState.errors.name && styles.inputError]}
                      placeholder="e.g., Studio A, 1BR Premium"
                      placeholderTextColor="#9CA3AF"
                      value={value}
                      onChangeText={onChange}
                      onBlur={onBlur}
                      autoCorrect={false}
                      editable={!submitting}
                    />
                  )}
                />
                {floorPlanForm.formState.errors.name && (
                  <Text style={styles.errorText}>{floorPlanForm.formState.errors.name.message}</Text>
                )}
              </View>

              {/* Base Rent Field */}
              <View style={styles.fieldContainer}>
                <Text style={styles.fieldLabel}>Base Rent ($/month) *</Text>
                <Controller
                  control={floorPlanForm.control}
                  name="base_rent"
                  rules={{
                    required: 'Base rent is required',
                    pattern: {
                      value: /^\d+(\.\d{1,2})?$/,
                      message: 'Please enter a valid amount'
                    }
                  }}
                  render={({ field: { onChange, onBlur, value } }) => (
                    <TextInput
                      style={[styles.input, floorPlanForm.formState.errors.base_rent && styles.inputError]}
                      placeholder="e.g., 1200"
                      placeholderTextColor="#9CA3AF"
                      value={value}
                      onChangeText={onChange}
                      onBlur={onBlur}
                      keyboardType="numeric"
                      editable={!submitting}
                    />
                  )}
                />
                {floorPlanForm.formState.errors.base_rent && (
                  <Text style={styles.errorText}>{floorPlanForm.formState.errors.base_rent.message}</Text>
                )}
              </View>

              {/* Bedrooms Field */}
              <View style={styles.fieldContainer}>
                <Text style={styles.fieldLabel}>Bedrooms *</Text>
                <Controller
                  control={floorPlanForm.control}
                  name="bedrooms"
                  rules={{
                    required: 'Number of bedrooms is required',
                    pattern: {
                      value: /^\d+$/,
                      message: 'Please enter a valid number'
                    }
                  }}
                  render={({ field: { onChange, onBlur, value } }) => (
                    <TextInput
                      style={[styles.input, floorPlanForm.formState.errors.bedrooms && styles.inputError]}
                      placeholder="e.g., 1"
                      placeholderTextColor="#9CA3AF"
                      value={value}
                      onChangeText={onChange}
                      onBlur={onBlur}
                      keyboardType="numeric"
                      editable={!submitting}
                    />
                  )}
                />
                {floorPlanForm.formState.errors.bedrooms && (
                  <Text style={styles.errorText}>{floorPlanForm.formState.errors.bedrooms.message}</Text>
                )}
              </View>

              {/* Bathrooms Field */}
              <View style={styles.fieldContainer}>
                <Text style={styles.fieldLabel}>Bathrooms *</Text>
                <Controller
                  control={floorPlanForm.control}
                  name="bathrooms"
                  rules={{
                    required: 'Number of bathrooms is required',
                    pattern: {
                      value: /^\d+(\.\d+)?$/,
                      message: 'Please enter a valid number (e.g., 1.5)'
                    }
                  }}
                  render={({ field: { onChange, onBlur, value } }) => (
                    <TextInput
                      style={[styles.input, floorPlanForm.formState.errors.bathrooms && styles.inputError]}
                      placeholder="e.g., 1.5"
                      placeholderTextColor="#9CA3AF"
                      value={value}
                      onChangeText={onChange}
                      onBlur={onBlur}
                      keyboardType="numeric"
                      editable={!submitting}
                    />
                  )}
                />
                {floorPlanForm.formState.errors.bathrooms && (
                  <Text style={styles.errorText}>{floorPlanForm.formState.errors.bathrooms.message}</Text>
                )}
              </View>

              {/* Submit Button */}
              <TouchableOpacity
                style={[styles.submitButton, submitting && styles.submitButtonDisabled]}
                onPress={floorPlanForm.handleSubmit(onSubmitFloorPlan)}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.submitButtonText}>Create Floor Plan</Text>
                )}
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </Modal>

      {/* Add Discount Tier Modal */}
      <Modal
        visible={showDiscountModal}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={handleCloseDiscountModal}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <TouchableOpacity
              style={styles.modalCloseButton}
              onPress={handleCloseDiscountModal}
            >
              <Ionicons name="close" size={24} color="#666" />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Add Discount Tier</Text>
            <View style={styles.modalCloseButton} />
          </View>

          <ScrollView style={styles.modalContent}>
            <View style={styles.formContainer}>
              {selectedFloorPlan && (
                <View style={styles.selectedFloorPlanInfo}>
                  <Text style={styles.selectedFloorPlanTitle}>
                    {selectedFloorPlan.name}
                  </Text>
                  <Text style={styles.selectedFloorPlanSubtitle}>
                    Current pledges: {selectedFloorPlan.pledge_count || 0}
                  </Text>
                </View>
              )}

              {/* Min Pledges Field */}
              <View style={styles.fieldContainer}>
                <Text style={styles.fieldLabel}>Minimum Pledges Required *</Text>
                <Controller
                  control={discountForm.control}
                  name="min_pledges"
                  rules={{
                    required: 'Minimum pledges is required',
                    pattern: {
                      value: /^\d+$/,
                      message: 'Please enter a valid number'
                    }
                  }}
                  render={({ field: { onChange, onBlur, value } }) => (
                    <TextInput
                      style={[styles.input, discountForm.formState.errors.min_pledges && styles.inputError]}
                      placeholder="e.g., 10"
                      placeholderTextColor="#9CA3AF"
                      value={value}
                      onChangeText={onChange}
                      onBlur={onBlur}
                      keyboardType="numeric"
                      editable={!submitting}
                    />
                  )}
                />
                {discountForm.formState.errors.min_pledges && (
                  <Text style={styles.errorText}>{discountForm.formState.errors.min_pledges.message}</Text>
                )}
              </View>

              {/* Discount Percentage Field */}
              <View style={styles.fieldContainer}>
                <Text style={styles.fieldLabel}>Discount Percentage *</Text>
                <Controller
                  control={discountForm.control}
                  name="discount_percentage"
                  rules={{
                    required: 'Discount percentage is required',
                    pattern: {
                      value: /^\d+(\.\d+)?$/,
                      message: 'Please enter a valid percentage'
                    }
                  }}
                  render={({ field: { onChange, onBlur, value } }) => (
                    <TextInput
                      style={[styles.input, discountForm.formState.errors.discount_percentage && styles.inputError]}
                      placeholder="e.g., 5"
                      placeholderTextColor="#9CA3AF"
                      value={value}
                      onChangeText={onChange}
                      onBlur={onBlur}
                      keyboardType="numeric"
                      editable={!submitting}
                    />
                  )}
                />
                {discountForm.formState.errors.discount_percentage && (
                  <Text style={styles.errorText}>{discountForm.formState.errors.discount_percentage.message}</Text>
                )}
              </View>

              {/* Submit Button */}
              <TouchableOpacity
                style={[styles.submitButton, submitting && styles.submitButtonDisabled]}
                onPress={discountForm.handleSubmit(onSubmitDiscountTier)}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.submitButtonText}>Add Discount Tier</Text>
                )}
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </Modal>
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
  createSection: {
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  createButton: {
    backgroundColor: '#007AFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 12,
    gap: 8,
  },
  createButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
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
    alignItems: 'flex-start',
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
  activeDiscountBadge: {
    backgroundColor: '#10B981',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  badgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '600',
  },
  statsContainer: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 16,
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
  currentDiscountContainer: {
    backgroundColor: '#F0FDF4',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  currentDiscountText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#065F46',
    marginBottom: 4,
  },
  discountedRentText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#10B981',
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
  progressText: {
    fontSize: 14,
    color: '#374151',
    flex: 1,
  },
  remainingText: {
    fontSize: 12,
    color: '#6B7280',
  },
  progressBarContainer: {
    height: 6,
    backgroundColor: '#E5E7EB',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    backgroundColor: '#007AFF',
    borderRadius: 3,
  },
  tiersContainer: {
    marginBottom: 16,
  },
  tiersTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  tierItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: '#F9FAFB',
    borderRadius: 6,
    marginBottom: 4,
  },
  activeTier: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  tierText: {
    fontSize: 13,
    color: '#374151',
  },
  cardActions: {
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  addTierButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    backgroundColor: '#F0F8FF',
    borderRadius: 8,
    gap: 6,
  },
  addTierText: {
    fontSize: 14,
    color: '#007AFF',
    fontWeight: '500',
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
  modalContainer: {
    flex: 1,
    backgroundColor: '#fff',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  modalCloseButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  modalContent: {
    flex: 1,
  },
  formContainer: {
    padding: 20,
  },
  selectedFloorPlanInfo: {
    backgroundColor: '#F0F8FF',
    padding: 16,
    borderRadius: 8,
    marginBottom: 20,
  },
  selectedFloorPlanTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 4,
  },
  selectedFloorPlanSubtitle: {
    fontSize: 14,
    color: '#6B7280',
  },
  fieldContainer: {
    marginBottom: 20,
  },
  fieldLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    backgroundColor: '#fff',
  },
  inputError: {
    borderColor: '#EF4444',
  },
  errorText: {
    fontSize: 14,
    color: '#EF4444',
    marginTop: 4,
  },
  pickerContainer: {
    gap: 8,
  },
  pickerOption: {
    padding: 16,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    backgroundColor: '#fff',
  },
  pickerOptionSelected: {
    borderColor: '#007AFF',
    backgroundColor: '#F0F8FF',
  },
  pickerOptionText: {
    fontSize: 16,
    color: '#374151',
  },
  pickerOptionTextSelected: {
    color: '#007AFF',
    fontWeight: '600',
  },
  submitButton: {
    backgroundColor: '#007AFF',
    paddingVertical: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 20,
  },
  submitButtonDisabled: {
    backgroundColor: '#9CA3AF',
  },
  submitButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});