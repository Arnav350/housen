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

import { apartmentApi, Apartment } from '../../services/api';
import { useAuth } from '../../services/AuthContext';

const { width } = Dimensions.get('window');
const CARD_WIDTH = width - 40;

interface ApartmentFormData {
  name: string;
  address: string;
}

export function ApartmentManagementScreen() {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [apartments, setApartments] = useState<Apartment[]>([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingApartment, setEditingApartment] = useState<Apartment | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { errors },
    reset,
    setValue
  } = useForm<ApartmentFormData>({
    defaultValues: {
      name: '',
      address: ''
    }
  });

  useFocusEffect(
    React.useCallback(() => {
      loadApartments();
    }, [])
  );

  const loadApartments = async () => {
    try {
      setLoading(true);
      const response = await apartmentApi.getAll();
      setApartments(response.apartments);
    } catch (error) {
      console.error('Error loading apartments:', error);
      Alert.alert('Error', 'Failed to load apartments. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadApartments();
    setRefreshing(false);
  };

  const handleCreateApartment = () => {
    reset({ name: '', address: '' });
    setEditingApartment(null);
    setShowCreateModal(true);
  };

  const handleEditApartment = (apartment: Apartment) => {
    setValue('name', apartment.name);
    setValue('address', apartment.address);
    setEditingApartment(apartment);
    setShowCreateModal(true);
  };

  const handleDeleteApartment = (apartment: Apartment) => {
    Alert.alert(
      'Delete Apartment',
      `Are you sure you want to delete "${apartment.name}"? This action cannot be undone and will also delete all associated floor plans and pledges.`,
      [
        {
          text: 'Cancel',
          style: 'cancel'
        },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await apartmentApi.delete(apartment.id);
              await loadApartments();
              Alert.alert('Success', 'Apartment deleted successfully');
            } catch (error: any) {
              console.error('Error deleting apartment:', error);
              Alert.alert('Error', error.message || 'Failed to delete apartment');
            }
          }
        }
      ]
    );
  };

  const onSubmit = async (data: ApartmentFormData) => {
    if (!data.name.trim() || !data.address.trim()) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    setSubmitting(true);
    try {
      if (editingApartment) {
        await apartmentApi.update(editingApartment.id, {
          name: data.name.trim(),
          address: data.address.trim()
        });
        Alert.alert('Success', 'Apartment updated successfully');
      } else {
        await apartmentApi.create({
          name: data.name.trim(),
          address: data.address.trim()
        });
        Alert.alert('Success', 'Apartment created successfully');
      }

      setShowCreateModal(false);
      reset();
      await loadApartments();
    } catch (error: any) {
      console.error('Error saving apartment:', error);
      Alert.alert('Error', error.message || 'Failed to save apartment');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCloseModal = () => {
    setShowCreateModal(false);
    setEditingApartment(null);
    reset();
  };

  const getApartmentStats = (apartment: Apartment) => {
    const floorPlanCount = apartment.floor_plans?.length || 0;
    const totalPledges = apartment.floor_plans?.reduce((sum, fp) => sum + (fp.pledge_count || 0), 0) || 0;
    const hasActiveDiscounts = apartment.floor_plans?.some(fp => fp.current_discount) || false;

    return { floorPlanCount, totalPledges, hasActiveDiscounts };
  };

  const renderApartmentCard = (apartment: Apartment) => {
    const stats = getApartmentStats(apartment);

    return (
      <View key={apartment.id} style={styles.apartmentCard}>
        <View style={styles.cardHeader}>
          <View style={styles.apartmentInfo}>
            <Text style={styles.apartmentName}>{apartment.name}</Text>
            <Text style={styles.apartmentAddress}>{apartment.address}</Text>
          </View>
          <View style={styles.cardActions}>
            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => handleEditApartment(apartment)}
            >
              <Ionicons name="pencil" size={18} color="#007AFF" />
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionButton, styles.deleteButton]}
              onPress={() => handleDeleteApartment(apartment)}
            >
              <Ionicons name="trash" size={18} color="#EF4444" />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.statsContainer}>
          <View style={styles.statItem}>
            <Ionicons name="layers-outline" size={16} color="#007AFF" />
            <Text style={styles.statText}>{stats.floorPlanCount} Floor Plans</Text>
          </View>
          <View style={styles.statItem}>
            <Ionicons name="people-outline" size={16} color="#10B981" />
            <Text style={styles.statText}>{stats.totalPledges} Pledges</Text>
          </View>
          {stats.hasActiveDiscounts && (
            <View style={styles.discountBadge}>
              <Text style={styles.discountText}>Active Discounts</Text>
            </View>
          )}
        </View>

        <View style={styles.cardFooter}>
          <Text style={styles.createdDate}>
            Created: {new Date(apartment.created_at).toLocaleDateString()}
          </Text>
          <TouchableOpacity style={styles.manageButton}>
            <Text style={styles.manageButtonText}>Manage Floor Plans</Text>
            <Ionicons name="chevron-forward" size={16} color="#007AFF" />
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={styles.loadingText}>Loading apartments...</Text>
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
          <Text style={styles.headerTitle}>Apartment Management</Text>
          <Text style={styles.headerSubtitle}>
            Manage your property portfolio and floor plans
          </Text>
        </View>

        {/* Summary Stats */}
        <View style={styles.summarySection}>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryNumber}>{apartments.length}</Text>
            <Text style={styles.summaryLabel}>Total Apartments</Text>
          </View>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryNumber}>
              {apartments.reduce((sum, apt) => sum + (apt.floor_plans?.length || 0), 0)}
            </Text>
            <Text style={styles.summaryLabel}>Floor Plans</Text>
          </View>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryNumber}>
              {apartments.reduce((sum, apt) => sum + getApartmentStats(apt).totalPledges, 0)}
            </Text>
            <Text style={styles.summaryLabel}>Total Pledges</Text>
          </View>
        </View>

        {/* Create Button */}
        <View style={styles.createSection}>
          <TouchableOpacity
            style={styles.createButton}
            onPress={handleCreateApartment}
          >
            <Ionicons name="add" size={24} color="#fff" />
            <Text style={styles.createButtonText}>Add New Apartment</Text>
          </TouchableOpacity>
        </View>

        {/* Apartments List */}
        <View style={styles.apartmentsSection}>
          {apartments.length > 0 ? (
            <>
              <Text style={styles.sectionTitle}>Your Apartments</Text>
              {apartments.map(renderApartmentCard)}
            </>
          ) : (
            <View style={styles.emptyState}>
              <Ionicons name="business-outline" size={64} color="#ccc" />
              <Text style={styles.emptyTitle}>No Apartments Yet</Text>
              <Text style={styles.emptyText}>
                Start by adding your first apartment property
              </Text>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Create/Edit Modal */}
      <Modal
        visible={showCreateModal}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={handleCloseModal}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <TouchableOpacity
              style={styles.modalCloseButton}
              onPress={handleCloseModal}
            >
              <Ionicons name="close" size={24} color="#666" />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>
              {editingApartment ? 'Edit Apartment' : 'Add New Apartment'}
            </Text>
            <View style={styles.modalCloseButton} />
          </View>

          <ScrollView style={styles.modalContent}>
            <View style={styles.formContainer}>
              {/* Name Field */}
              <View style={styles.fieldContainer}>
                <Text style={styles.fieldLabel}>Apartment Name *</Text>
                <Controller
                  control={control}
                  name="name"
                  rules={{
                    required: 'Apartment name is required',
                    minLength: {
                      value: 2,
                      message: 'Name must be at least 2 characters'
                    }
                  }}
                  render={({ field: { onChange, onBlur, value } }) => (
                    <TextInput
                      style={[styles.input, errors.name && styles.inputError]}
                      placeholder="e.g., University Heights"
                      placeholderTextColor="#9CA3AF"
                      value={value}
                      onChangeText={onChange}
                      onBlur={onBlur}
                      autoCorrect={false}
                      editable={!submitting}
                    />
                  )}
                />
                {errors.name && (
                  <Text style={styles.errorText}>{errors.name.message}</Text>
                )}
              </View>

              {/* Address Field */}
              <View style={styles.fieldContainer}>
                <Text style={styles.fieldLabel}>Address *</Text>
                <Controller
                  control={control}
                  name="address"
                  rules={{
                    required: 'Address is required',
                    minLength: {
                      value: 5,
                      message: 'Address must be at least 5 characters'
                    }
                  }}
                  render={({ field: { onChange, onBlur, value } }) => (
                    <TextInput
                      style={[styles.input, errors.address && styles.inputError]}
                      placeholder="e.g., 123 University Ave, College Town, ST 12345"
                      placeholderTextColor="#9CA3AF"
                      value={value}
                      onChangeText={onChange}
                      onBlur={onBlur}
                      autoCorrect={false}
                      multiline
                      numberOfLines={3}
                      editable={!submitting}
                    />
                  )}
                />
                {errors.address && (
                  <Text style={styles.errorText}>{errors.address.message}</Text>
                )}
              </View>

              {/* Submit Button */}
              <TouchableOpacity
                style={[styles.submitButton, submitting && styles.submitButtonDisabled]}
                onPress={handleSubmit(onSubmit)}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.submitButtonText}>
                    {editingApartment ? 'Update Apartment' : 'Create Apartment'}
                  </Text>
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
  apartmentsSection: {
    paddingHorizontal: 20,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 16,
  },
  apartmentCard: {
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
  apartmentInfo: {
    flex: 1,
    marginRight: 16,
  },
  apartmentName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 4,
  },
  apartmentAddress: {
    fontSize: 14,
    color: '#6B7280',
  },
  cardActions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#f8f9fa',
    justifyContent: 'center',
    alignItems: 'center',
  },
  deleteButton: {
    backgroundColor: '#fef2f2',
  },
  statsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginBottom: 16,
    flexWrap: 'wrap',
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
  discountBadge: {
    backgroundColor: '#10B981',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  discountText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '600',
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  createdDate: {
    fontSize: 12,
    color: '#9CA3AF',
  },
  manageButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  manageButtonText: {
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
    textAlignVertical: 'top',
  },
  inputError: {
    borderColor: '#EF4444',
  },
  errorText: {
    fontSize: 14,
    color: '#EF4444',
    marginTop: 4,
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