import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  RefreshControl,
  Modal,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { Ionicons } from '@expo/vector-icons';

import { apartmentApi, Apartment, FloorPlan } from '../../services/api';
import { MainStackParamList } from '../../navigation/MainNavigator';

type ApartmentListNavigationProp = StackNavigationProp<MainStackParamList>;

interface FilterOptions {
  minRent: number;
  maxRent: number;
  bedrooms: string; // 'any', '0', '1', '2', '3+'
  hasDiscounts: boolean;
  sortBy: 'popularity' | 'rent_low' | 'rent_high' | 'name';
}

const DEFAULT_FILTERS: FilterOptions = {
  minRent: 0,
  maxRent: 5000,
  bedrooms: 'any',
  hasDiscounts: false,
  sortBy: 'popularity',
};

export function ApartmentListScreen() {
  const navigation = useNavigation<ApartmentListNavigationProp>();
  const [apartments, setApartments] = useState<Apartment[]>([]);
  const [filteredApartments, setFilteredApartments] = useState<Apartment[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filters, setFilters] = useState<FilterOptions>(DEFAULT_FILTERS);
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    loadApartments();
  }, []);

  useEffect(() => {
    applyFilters();
  }, [searchQuery, filters, apartments]);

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

  const applyFilters = () => {
    let filtered = [...apartments];

    // Search filter
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(
        apartment =>
          apartment.name.toLowerCase().includes(query) ||
          apartment.address.toLowerCase().includes(query) ||
          apartment.floor_plans?.some(fp => fp.name.toLowerCase().includes(query))
      );
    }

    // Rent range filter
    filtered = filtered.filter(apartment => {
      if (!apartment.floor_plans || apartment.floor_plans.length === 0) return true;

      const minApartmentRent = Math.min(
        ...apartment.floor_plans.map(fp => fp.discounted_rent || fp.base_rent)
      );
      const maxApartmentRent = Math.max(
        ...apartment.floor_plans.map(fp => fp.discounted_rent || fp.base_rent)
      );

      return maxApartmentRent >= filters.minRent && minApartmentRent <= filters.maxRent;
    });

    // Bedrooms filter
    if (filters.bedrooms !== 'any') {
      filtered = filtered.filter(apartment => {
        if (!apartment.floor_plans) return false;

        if (filters.bedrooms === '3+') {
          return apartment.floor_plans.some(fp => fp.bedrooms >= 3);
        } else {
          const bedroomCount = parseInt(filters.bedrooms);
          return apartment.floor_plans.some(fp => fp.bedrooms === bedroomCount);
        }
      });
    }

    // Discounts filter
    if (filters.hasDiscounts) {
      filtered = filtered.filter(apartment =>
        apartment.floor_plans?.some(fp => fp.current_discount)
      );
    }

    // Sort
    filtered.sort((a, b) => {
      switch (filters.sortBy) {
        case 'popularity':
          const aPledges = a.floor_plans?.reduce((sum, fp) => sum + (fp.pledge_count || 0), 0) || 0;
          const bPledges = b.floor_plans?.reduce((sum, fp) => sum + (fp.pledge_count || 0), 0) || 0;
          return bPledges - aPledges;

        case 'rent_low':
          const aMinRent = Math.min(
            ...(a.floor_plans?.map(fp => fp.discounted_rent || fp.base_rent) || [Infinity])
          );
          const bMinRent = Math.min(
            ...(b.floor_plans?.map(fp => fp.discounted_rent || fp.base_rent) || [Infinity])
          );
          return aMinRent - bMinRent;

        case 'rent_high':
          const aMaxRent = Math.max(
            ...(a.floor_plans?.map(fp => fp.discounted_rent || fp.base_rent) || [0])
          );
          const bMaxRent = Math.max(
            ...(b.floor_plans?.map(fp => fp.discounted_rent || fp.base_rent) || [0])
          );
          return bMaxRent - aMaxRent;

        case 'name':
          return a.name.localeCompare(b.name);

        default:
          return 0;
      }
    });

    setFilteredApartments(filtered);
  };

  const resetFilters = () => {
    setFilters(DEFAULT_FILTERS);
    setSearchQuery('');
  };

  const getActiveFilterCount = () => {
    let count = 0;
    if (filters.minRent > 0) count++;
    if (filters.maxRent < 5000) count++;
    if (filters.bedrooms !== 'any') count++;
    if (filters.hasDiscounts) count++;
    if (filters.sortBy !== 'popularity') count++;
    return count;
  };

  const getApartmentStats = (apartment: Apartment) => {
    const totalPledges =
      apartment.floor_plans?.reduce((sum, fp) => sum + (fp.pledge_count || 0), 0) || 0;
    const floorPlanCount = apartment.floor_plans?.length || 0;
    const hasActiveDiscounts = apartment.floor_plans?.some(fp => fp.current_discount) || false;
    const minRent = apartment.floor_plans?.length
      ? Math.min(...apartment.floor_plans.map(fp => fp.discounted_rent || fp.base_rent))
      : 0;
    const maxRent = apartment.floor_plans?.length
      ? Math.max(...apartment.floor_plans.map(fp => fp.discounted_rent || fp.base_rent))
      : 0;

    return { totalPledges, floorPlanCount, hasActiveDiscounts, minRent, maxRent };
  };

  const renderProgressBar = (floorPlan: FloorPlan) => {
    if (!floorPlan.next_tier) return null;

    const progress = (floorPlan.pledge_count || 0) / floorPlan.next_tier.min_pledges;
    const percentage = Math.min(progress * 100, 100);

    return (
      <View style={styles.progressContainer}>
        <View style={styles.progressBar}>
          <View style={[styles.progressFill, { width: `${percentage}%` }]} />
        </View>
        <Text style={styles.progressText}>
          {floorPlan.pledge_count || 0}/{floorPlan.next_tier.min_pledges} for{' '}
          {floorPlan.next_tier.discount_percentage}% off
        </Text>
      </View>
    );
  };

  const renderApartmentCard = ({ item: apartment }: { item: Apartment }) => {
    const stats = getApartmentStats(apartment);

    return (
      <TouchableOpacity
        style={styles.apartmentCard}
        onPress={() => navigation.navigate('ApartmentDetail', { apartmentId: apartment.id })}
      >
        <View style={styles.cardHeader}>
          <Text style={styles.apartmentName}>{apartment.name}</Text>
          {stats.hasActiveDiscounts && (
            <View style={styles.discountBadge}>
              <Ionicons name='pricetag' size={12} color='#fff' />
              <Text style={styles.discountText}>Discounts Active</Text>
            </View>
          )}
        </View>

        <Text style={styles.apartmentAddress}>{apartment.address}</Text>

        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <Ionicons name='home-outline' size={16} color='#007AFF' />
            <Text style={styles.statText}>{stats.floorPlanCount} floor plans</Text>
          </View>
          <View style={styles.statItem}>
            <Ionicons name='people-outline' size={16} color='#007AFF' />
            <Text style={styles.statText}>{stats.totalPledges} pledges</Text>
          </View>
        </View>

        <View style={styles.rentRange}>
          <Text style={styles.rentLabel}>Rent Range:</Text>
          <Text style={styles.rentText}>
            ${stats.minRent.toLocaleString()} - ${stats.maxRent.toLocaleString()}/month
          </Text>
        </View>

        {/* Progress bars for floor plans with next tiers */}
        {apartment.floor_plans
          ?.filter(fp => fp.next_tier)
          .slice(0, 2)
          .map(floorPlan => (
            <View key={floorPlan.id} style={styles.floorPlanProgress}>
              <Text style={styles.floorPlanName}>{floorPlan.name}</Text>
              {renderProgressBar(floorPlan)}
            </View>
          ))}

        <View style={styles.cardFooter}>
          <Text style={styles.viewDetailsText}>View Details</Text>
          <Ionicons name='chevron-forward' size={16} color='#007AFF' />
        </View>
      </TouchableOpacity>
    );
  };

  const renderFiltersModal = () => (
    <Modal visible={showFilters} animationType='slide' presentationStyle='pageSheet'>
      <View style={styles.modalContainer}>
        <View style={styles.modalHeader}>
          <TouchableOpacity onPress={() => setShowFilters(false)}>
            <Text style={styles.cancelText}>Cancel</Text>
          </TouchableOpacity>
          <Text style={styles.modalTitle}>Filters</Text>
          <TouchableOpacity onPress={resetFilters}>
            <Text style={styles.resetText}>Reset</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.filterSection}>
          <Text style={styles.filterLabel}>Rent Range</Text>
          <View style={styles.rentInputs}>
            <TextInput
              style={styles.rentInput}
              placeholder='Min'
              value={filters.minRent.toString()}
              onChangeText={text => setFilters(prev => ({ ...prev, minRent: parseInt(text) || 0 }))}
              keyboardType='numeric'
            />
            <Text style={styles.rentSeparator}>to</Text>
            <TextInput
              style={styles.rentInput}
              placeholder='Max'
              value={filters.maxRent.toString()}
              onChangeText={text =>
                setFilters(prev => ({ ...prev, maxRent: parseInt(text) || 5000 }))
              }
              keyboardType='numeric'
            />
          </View>
        </View>

        <View style={styles.filterSection}>
          <Text style={styles.filterLabel}>Bedrooms</Text>
          <View style={styles.bedroomOptions}>
            {['any', '0', '1', '2', '3+'].map(option => (
              <TouchableOpacity
                key={option}
                style={[
                  styles.bedroomOption,
                  filters.bedrooms === option && styles.bedroomOptionSelected,
                ]}
                onPress={() => setFilters(prev => ({ ...prev, bedrooms: option }))}
              >
                <Text
                  style={[
                    styles.bedroomOptionText,
                    filters.bedrooms === option && styles.bedroomOptionTextSelected,
                  ]}
                >
                  {option === 'any' ? 'Any' : option === '3+' ? '3+' : option}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.filterSection}>
          <TouchableOpacity
            style={styles.checkboxRow}
            onPress={() => setFilters(prev => ({ ...prev, hasDiscounts: !prev.hasDiscounts }))}
          >
            <Ionicons
              name={filters.hasDiscounts ? 'checkbox' : 'square-outline'}
              size={24}
              color='#007AFF'
            />
            <Text style={styles.checkboxText}>Only show apartments with active discounts</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.filterSection}>
          <Text style={styles.filterLabel}>Sort By</Text>
          {[
            { key: 'popularity', label: 'Most Popular' },
            { key: 'rent_low', label: 'Rent: Low to High' },
            { key: 'rent_high', label: 'Rent: High to Low' },
            { key: 'name', label: 'Name A-Z' },
          ].map(option => (
            <TouchableOpacity
              key={option.key}
              style={styles.sortOption}
              onPress={() => setFilters(prev => ({ ...prev, sortBy: option.key as any }))}
            >
              <Text style={styles.sortOptionText}>{option.label}</Text>
              <Ionicons
                name={filters.sortBy === option.key ? 'radio-button-on' : 'radio-button-off'}
                size={20}
                color='#007AFF'
              />
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity style={styles.applyButton} onPress={() => setShowFilters(false)}>
          <Text style={styles.applyButtonText}>Apply Filters</Text>
        </TouchableOpacity>
      </View>
    </Modal>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size='large' color='#007AFF' />
        <Text style={styles.loadingText}>Loading apartments...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Search and Filter Bar */}
      <View style={styles.searchContainer}>
        <View style={styles.searchBar}>
          <Ionicons name='search' size={20} color='#666' style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder='Search apartments...'
            placeholderTextColor='#999'
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>
        <TouchableOpacity
          style={[styles.filterButton, getActiveFilterCount() > 0 && styles.filterButtonActive]}
          onPress={() => setShowFilters(true)}
        >
          <Ionicons
            name='options'
            size={20}
            color={getActiveFilterCount() > 0 ? '#fff' : '#007AFF'}
          />
          {getActiveFilterCount() > 0 && (
            <View style={styles.filterBadge}>
              <Text style={styles.filterBadgeText}>{getActiveFilterCount()}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {/* Results Header */}
      <View style={styles.resultsHeader}>
        <Text style={styles.resultsText}>
          {filteredApartments.length} apartment{filteredApartments.length !== 1 ? 's' : ''} found
        </Text>
        {(searchQuery || getActiveFilterCount() > 0) && (
          <TouchableOpacity
            onPress={() => {
              setSearchQuery('');
              setFilters(DEFAULT_FILTERS);
            }}
          >
            <Text style={styles.clearFiltersText}>Clear All</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Apartment List */}
      <FlatList
        data={filteredApartments}
        renderItem={renderApartmentCard}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.listContainer}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={() => (
          <View style={styles.emptyState}>
            <Ionicons name='home-outline' size={64} color='#ccc' />
            <Text style={styles.emptyTitle}>No apartments found</Text>
            <Text style={styles.emptyText}>Try adjusting your search or filter criteria</Text>
          </View>
        )}
      />

      {renderFiltersModal()}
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
  searchContainer: {
    flexDirection: 'row',
    padding: 16,
    backgroundColor: '#fff',
    gap: 12,
  },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  searchIcon: {
    marginRight: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: '#333',
  },
  filterButton: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#f8f9fa',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  filterButtonActive: {
    backgroundColor: '#007AFF',
  },
  filterBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    backgroundColor: '#EF4444',
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  filterBadgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
  },
  resultsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  resultsText: {
    fontSize: 14,
    color: '#666',
  },
  clearFiltersText: {
    fontSize: 14,
    color: '#007AFF',
    fontWeight: '500',
  },
  listContainer: {
    paddingVertical: 8,
  },
  apartmentCard: {
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginVertical: 8,
    borderRadius: 16,
    padding: 20,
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
    marginBottom: 8,
  },
  apartmentName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
    flex: 1,
    marginRight: 12,
  },
  discountBadge: {
    backgroundColor: '#10B981',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  discountText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '600',
  },
  apartmentAddress: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 16,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 12,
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
  rentRange: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  rentLabel: {
    fontSize: 14,
    color: '#6B7280',
    marginRight: 8,
  },
  rentText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1F2937',
  },
  floorPlanProgress: {
    marginBottom: 12,
  },
  floorPlanName: {
    fontSize: 14,
    fontWeight: '500',
    color: '#374151',
    marginBottom: 8,
  },
  progressContainer: {
    marginBottom: 4,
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
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  viewDetailsText: {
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
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  cancelText: {
    fontSize: 16,
    color: '#666',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  resetText: {
    fontSize: 16,
    color: '#007AFF',
  },
  filterSection: {
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  filterLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 12,
  },
  rentInputs: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rentInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 16,
  },
  rentSeparator: {
    fontSize: 16,
    color: '#666',
  },
  bedroomOptions: {
    flexDirection: 'row',
    gap: 8,
  },
  bedroomOption: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#D1D5DB',
  },
  bedroomOptionSelected: {
    backgroundColor: '#007AFF',
    borderColor: '#007AFF',
  },
  bedroomOptionText: {
    fontSize: 14,
    color: '#374151',
  },
  bedroomOptionTextSelected: {
    color: '#fff',
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  checkboxText: {
    fontSize: 16,
    color: '#374151',
  },
  sortOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
  },
  sortOptionText: {
    fontSize: 16,
    color: '#374151',
  },
  applyButton: {
    backgroundColor: '#007AFF',
    marginHorizontal: 20,
    marginVertical: 20,
    paddingVertical: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  applyButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});
