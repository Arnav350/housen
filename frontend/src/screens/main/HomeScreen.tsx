import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  RefreshControl,
  Dimensions
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { Ionicons } from '@expo/vector-icons';

import { apartmentApi, Apartment } from '../../services/api';
import { useAuth } from '../../services/AuthContext';
import { MainStackParamList } from '../../navigation/MainNavigator';

type HomeNavigationProp = StackNavigationProp<MainStackParamList>;

const { width } = Dimensions.get('window');
const CARD_WIDTH = width - 40;

export function HomeScreen() {
  const navigation = useNavigation<HomeNavigationProp>();
  const { profile } = useAuth();
  const [apartments, setApartments] = useState<Apartment[]>([]);
  const [filteredApartments, setFilteredApartments] = useState<Apartment[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    loadApartments();
  }, []);

  useEffect(() => {
    filterApartments();
  }, [searchQuery, apartments]);

  const loadApartments = async () => {
    try {
      setLoading(true);
      const response = await apartmentApi.getAll();

      // Sort apartments by total pledge count (most popular first)
      const sortedApartments = response.apartments.sort((a, b) => {
        const aPledges = a.floor_plans?.reduce((sum, fp) => sum + (fp.pledge_count || 0), 0) || 0;
        const bPledges = b.floor_plans?.reduce((sum, fp) => sum + (fp.pledge_count || 0), 0) || 0;
        return bPledges - aPledges;
      });

      setApartments(sortedApartments);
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

  const filterApartments = () => {
    if (!searchQuery.trim()) {
      setFilteredApartments(apartments);
      return;
    }

    const query = searchQuery.toLowerCase();
    const filtered = apartments.filter(apartment =>
      apartment.name.toLowerCase().includes(query) ||
      apartment.address.toLowerCase().includes(query) ||
      apartment.floor_plans?.some(fp =>
        fp.name.toLowerCase().includes(query) ||
        fp.bedrooms.toString().includes(query)
      )
    );

    setFilteredApartments(filtered);
  };

  const navigateToApartment = (apartmentId: string) => {
    navigation.navigate('ApartmentDetail', { apartmentId });
  };

  const navigateToApartmentList = () => {
    navigation.navigate('HomeTabs', { screen: 'Apartments' });
  };

  const getApartmentStats = (apartment: Apartment) => {
    const totalPledges = apartment.floor_plans?.reduce((sum, fp) => sum + (fp.pledge_count || 0), 0) || 0;
    const floorPlanCount = apartment.floor_plans?.length || 0;
    const hasActiveDiscounts = apartment.floor_plans?.some(fp => fp.current_discount) || false;

    return { totalPledges, floorPlanCount, hasActiveDiscounts };
  };

  const renderApartmentCard = (apartment: Apartment, index: number) => {
    const stats = getApartmentStats(apartment);
    const isFeatured = index < 3; // First 3 are featured

    return (
      <TouchableOpacity
        key={apartment.id}
        style={[
          styles.apartmentCard,
          isFeatured && styles.featuredCard
        ]}
        onPress={() => navigateToApartment(apartment.id)}
      >
        {isFeatured && (
          <View style={styles.featuredBadge}>
            <Ionicons name="star" size={12} color="#fff" />
            <Text style={styles.featuredText}>Featured</Text>
          </View>
        )}

        <View style={styles.cardHeader}>
          <Text style={styles.apartmentName}>{apartment.name}</Text>
          {stats.hasActiveDiscounts && (
            <View style={styles.discountBadge}>
              <Text style={styles.discountText}>Discounts Available!</Text>
            </View>
          )}
        </View>

        <Text style={styles.apartmentAddress}>{apartment.address}</Text>

        <View style={styles.statsContainer}>
          <View style={styles.statItem}>
            <Ionicons name="home-outline" size={16} color="#007AFF" />
            <Text style={styles.statText}>{stats.floorPlanCount} Floor Plans</Text>
          </View>
          <View style={styles.statItem}>
            <Ionicons name="people-outline" size={16} color="#007AFF" />
            <Text style={styles.statText}>{stats.totalPledges} Pledges</Text>
          </View>
        </View>

        {apartment.floor_plans && apartment.floor_plans.length > 0 && (
          <View style={styles.floorPlanPreview}>
            <Text style={styles.previewTitle}>Starting from:</Text>
            <Text style={styles.rentPrice}>
              ${Math.min(...apartment.floor_plans.map(fp => fp.discounted_rent || fp.base_rent)).toLocaleString()}/month
            </Text>
          </View>
        )}

        <View style={styles.cardFooter}>
          <Text style={styles.viewDetailsText}>Tap to view details</Text>
          <Ionicons name="chevron-forward" size={16} color="#666" />
        </View>
      </TouchableOpacity>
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
          Welcome back, {profile?.full_name?.split(' ')[0] || 'Student'}!
        </Text>
        <Text style={styles.subHeaderText}>
          Find your perfect student housing with group discounts
        </Text>
      </View>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <View style={styles.searchBar}>
          <Ionicons name="search" size={20} color="#666" style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search apartments, locations, or room types..."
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

      {/* Quick Stats */}
      <View style={styles.quickStats}>
        <View style={styles.statCard}>
          <Text style={styles.statNumber}>{apartments.length}</Text>
          <Text style={styles.statLabel}>Apartments</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statNumber}>
            {apartments.reduce((sum, apt) => sum + (apt.floor_plans?.length || 0), 0)}
          </Text>
          <Text style={styles.statLabel}>Floor Plans</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statNumber}>
            {apartments.reduce((sum, apt) => sum + getApartmentStats(apt).totalPledges, 0)}
          </Text>
          <Text style={styles.statLabel}>Active Pledges</Text>
        </View>
      </View>

      {/* Featured Apartments Section */}
      {filteredApartments.length > 0 && (
        <>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>
              {searchQuery ? 'Search Results' : 'Featured Apartments'}
            </Text>
            {!searchQuery && (
              <TouchableOpacity onPress={navigateToApartmentList}>
                <Text style={styles.viewAllText}>View All</Text>
              </TouchableOpacity>
            )}
          </View>

          {filteredApartments.map((apartment, index) =>
            renderApartmentCard(apartment, index)
          )}
        </>
      )}

      {/* Empty State */}
      {filteredApartments.length === 0 && (
        <View style={styles.emptyState}>
          <Ionicons name="home-outline" size={64} color="#ccc" />
          <Text style={styles.emptyTitle}>
            {searchQuery ? 'No apartments found' : 'No apartments available'}
          </Text>
          <Text style={styles.emptyText}>
            {searchQuery
              ? 'Try adjusting your search terms'
              : 'Check back later for new listings'
            }
          </Text>
          {searchQuery && (
            <TouchableOpacity
              style={styles.clearSearchButton}
              onPress={() => setSearchQuery('')}
            >
              <Text style={styles.clearSearchText}>Clear Search</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* Call to Action */}
      {!searchQuery && apartments.length > 0 && (
        <View style={styles.ctaContainer}>
          <Text style={styles.ctaTitle}>Ready to find your home?</Text>
          <Text style={styles.ctaText}>
            Browse all available apartments and start pledging to unlock group discounts!
          </Text>
          <TouchableOpacity
            style={styles.ctaButton}
            onPress={navigateToApartmentList}
          >
            <Text style={styles.ctaButtonText}>Browse All Apartments</Text>
            <Ionicons name="arrow-forward" size={16} color="#fff" />
          </TouchableOpacity>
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
  searchContainer: {
    padding: 20,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  searchBar: {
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
  clearButton: {
    marginLeft: 8,
  },
  quickStats: {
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
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  viewAllText: {
    fontSize: 16,
    color: '#007AFF',
    fontWeight: '600',
  },
  apartmentCard: {
    backgroundColor: '#fff',
    marginHorizontal: 20,
    marginBottom: 16,
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    position: 'relative',
  },
  featuredCard: {
    borderWidth: 2,
    borderColor: '#007AFF',
  },
  featuredBadge: {
    position: 'absolute',
    top: 12,
    right: 12,
    backgroundColor: '#007AFF',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  featuredText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '600',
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
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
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
  floorPlanPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
    marginBottom: 12,
  },
  previewTitle: {
    fontSize: 14,
    color: '#6B7280',
  },
  rentPrice: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#007AFF',
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
    marginBottom: 20,
  },
  clearSearchButton: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  clearSearchText: {
    color: '#fff',
    fontWeight: '600',
  },
  ctaContainer: {
    margin: 20,
    padding: 24,
    backgroundColor: '#007AFF',
    borderRadius: 16,
    alignItems: 'center',
  },
  ctaTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 8,
    textAlign: 'center',
  },
  ctaText: {
    fontSize: 14,
    color: '#B3D7FF',
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 20,
  },
  ctaButton: {
    backgroundColor: '#fff',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
    gap: 8,
  },
  ctaButtonText: {
    color: '#007AFF',
    fontWeight: '600',
    fontSize: 16,
  },
});