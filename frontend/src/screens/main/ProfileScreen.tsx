import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  Dimensions
} from 'react-native';
import { useForm, Controller } from 'react-hook-form';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';

import { useAuth } from '../../services/AuthContext';
import { pledgeApi, Pledge } from '../../services/api';
import { MainStackParamList } from '../../navigation/MainNavigator';

const { width } = Dimensions.get('window');

type ProfileNavigationProp = StackNavigationProp<MainStackParamList>;

interface ProfileFormData {
  fullName: string;
}

interface UserStats {
  totalPledges: number;
  activePledges: number;
  convertedPledges: number;
  cancelledPledges: number;
  totalSavings: number;
}

export function ProfileScreen() {
  const navigation = useNavigation<ProfileNavigationProp>();
  const { user, profile, signOut, updateProfile } = useAuth();
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [userPledges, setUserPledges] = useState<Pledge[]>([]);
  const [userStats, setUserStats] = useState<UserStats>({
    totalPledges: 0,
    activePledges: 0,
    convertedPledges: 0,
    cancelledPledges: 0,
    totalSavings: 0
  });

  const {
    control,
    handleSubmit,
    formState: { errors },
    reset
  } = useForm<ProfileFormData>({
    defaultValues: {
      fullName: profile?.full_name || ''
    }
  });

  useFocusEffect(
    React.useCallback(() => {
      loadUserPledges();
    }, [])
  );

  useEffect(() => {
    if (userPledges.length > 0) {
      calculateUserStats();
    }
  }, [userPledges]);

  const loadUserPledges = async () => {
    try {
      const response = await pledgeApi.getMy();
      setUserPledges(response.pledges);
    } catch (error) {
      console.error('Error loading user pledges:', error);
    }
  };

  const calculateUserStats = () => {
    const stats = userPledges.reduce(
      (acc, pledge) => {
        acc.totalPledges++;

        switch (pledge.status) {
          case 'active':
            acc.activePledges++;
            break;
          case 'converted':
            acc.convertedPledges++;
            break;
          case 'cancelled':
            acc.cancelledPledges++;
            break;
        }

        // Calculate savings if pledge has discount
        if (pledge.floor_plan && pledge.status === 'active') {
          const baseRent = pledge.floor_plan.base_rent;
          const discountedRent = pledge.floor_plan.discounted_rent || baseRent;
          const monthlySavings = baseRent - discountedRent;
          acc.totalSavings += monthlySavings * 12; // Annual savings
        }

        return acc;
      },
      { totalPledges: 0, activePledges: 0, convertedPledges: 0, cancelledPledges: 0, totalSavings: 0 }
    );

    setUserStats(stats);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadUserPledges();
    setRefreshing(false);
  };

  const handleEditToggle = () => {
    if (isEditing) {
      reset({ fullName: profile?.full_name || '' });
    }
    setIsEditing(!isEditing);
  };

  const onSubmit = async (data: ProfileFormData) => {
    if (!data.fullName.trim()) {
      Alert.alert('Error', 'Full name cannot be empty');
      return;
    }

    setLoading(true);
    try {
      await updateProfile({ full_name: data.fullName.trim() });
      setIsEditing(false);
      Alert.alert('Success', 'Profile updated successfully');
    } catch (error: any) {
      console.error('Error updating profile:', error);
      Alert.alert(
        'Update Failed',
        error.message || 'Failed to update profile. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = () => {
    Alert.alert(
      'Sign Out',
      'Are you sure you want to sign out?',
      [
        {
          text: 'Cancel',
          style: 'cancel'
        },
        {
          text: 'Sign Out',
          style: 'destructive',
          onPress: async () => {
            try {
              await signOut();
            } catch (error) {
              console.error('Error signing out:', error);
              Alert.alert('Error', 'Failed to sign out. Please try again.');
            }
          }
        }
      ]
    );
  };

  const getRoleBadgeColor = (role: string) => {
    return role === 'manager' ? '#28A745' : '#007AFF';
  };

  if (!user || !profile) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={styles.loadingText}>Loading profile...</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContainer}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        <View style={styles.content}>
          {/* Profile Header */}
          <View style={styles.header}>
            <View style={styles.avatarContainer}>
              <Ionicons name="person" size={60} color="#007AFF" />
            </View>
            <Text style={styles.name}>{profile.full_name}</Text>
            <Text style={styles.email}>{profile.email}</Text>
            <View style={[styles.roleBadge, { backgroundColor: getRoleBadgeColor(profile.role) }]}>
              <Text style={styles.roleText}>
                {profile.role === 'manager' ? 'Manager' : 'Student'}
              </Text>
            </View>
          </View>

          {/* User Statistics */}
          <View style={styles.statsSection}>
            <Text style={styles.sectionTitle}>Your Activity</Text>
            <View style={styles.statsGrid}>
              <View style={styles.statCard}>
                <Text style={styles.statNumber}>{userStats.totalPledges}</Text>
                <Text style={styles.statLabel}>Total Pledges</Text>
              </View>
              <View style={styles.statCard}>
                <Text style={[styles.statNumber, { color: '#10B981' }]}>{userStats.activePledges}</Text>
                <Text style={styles.statLabel}>Active</Text>
              </View>
              <View style={styles.statCard}>
                <Text style={[styles.statNumber, { color: '#007AFF' }]}>{userStats.convertedPledges}</Text>
                <Text style={styles.statLabel}>Converted</Text>
              </View>
              <View style={styles.statCard}>
                <Text style={[styles.statNumber, { color: '#EF4444' }]}>{userStats.cancelledPledges}</Text>
                <Text style={styles.statLabel}>Cancelled</Text>
              </View>
            </View>
            {userStats.totalSavings > 0 && (
              <View style={styles.savingsCard}>
                <View style={styles.savingsHeader}>
                  <Ionicons name="trending-down" size={24} color="#10B981" />
                  <Text style={styles.savingsTitle}>Annual Savings Potential</Text>
                </View>
                <Text style={styles.savingsAmount}>${userStats.totalSavings.toLocaleString()}</Text>
                <Text style={styles.savingsNote}>
                  Based on your active pledges with current discounts
                </Text>
              </View>
            )}
          </View>

          {/* Quick Actions */}
          <View style={styles.quickActionsSection}>
            <Text style={styles.sectionTitle}>Quick Actions</Text>
            <View style={styles.actionsList}>
              {profile?.role === 'manager' ? (
                <>
                  <TouchableOpacity
                    style={styles.quickActionButton}
                    onPress={() => navigation.navigate('Dashboard')}
                  >
                    <View style={styles.actionIconContainer}>
                      <Ionicons name="analytics-outline" size={24} color="#007AFF" />
                    </View>
                    <View style={styles.actionContent}>
                      <Text style={styles.actionTitle}>Manager Dashboard</Text>
                      <Text style={styles.actionSubtitle}>View analytics and manage properties</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.quickActionButton}
                    onPress={() => navigation.navigate('ApartmentManagement')}
                  >
                    <View style={styles.actionIconContainer}>
                      <Ionicons name="business-outline" size={24} color="#10B981" />
                    </View>
                    <View style={styles.actionContent}>
                      <Text style={styles.actionTitle}>Manage Apartments</Text>
                      <Text style={styles.actionSubtitle}>Add and edit property listings</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.quickActionButton}
                    onPress={() => navigation.navigate('StudentAnalytics')}
                  >
                    <View style={styles.actionIconContainer}>
                      <Ionicons name="people-outline" size={24} color="#8B5CF6" />
                    </View>
                    <View style={styles.actionContent}>
                      <Text style={styles.actionTitle}>Student Analytics</Text>
                      <Text style={styles.actionSubtitle}>Monitor student activity and pledges</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
                  </TouchableOpacity>
                </>
              ) : (
                <>
                  <TouchableOpacity style={styles.quickActionButton}>
                    <View style={styles.actionIconContainer}>
                      <Ionicons name="home-outline" size={24} color="#007AFF" />
                    </View>
                    <View style={styles.actionContent}>
                      <Text style={styles.actionTitle}>Browse Apartments</Text>
                      <Text style={styles.actionSubtitle}>Find new housing options</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
                  </TouchableOpacity>

                  <TouchableOpacity style={styles.quickActionButton}>
                    <View style={styles.actionIconContainer}>
                      <Ionicons name="people-outline" size={24} color="#10B981" />
                    </View>
                    <View style={styles.actionContent}>
                      <Text style={styles.actionTitle}>My Pledges</Text>
                      <Text style={styles.actionSubtitle}>Manage your pledges and referrals</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
                  </TouchableOpacity>

                  <TouchableOpacity style={styles.quickActionButton}>
                    <View style={styles.actionIconContainer}>
                      <Ionicons name="share-outline" size={24} color="#F59E0B" />
                    </View>
                    <View style={styles.actionContent}>
                      <Text style={styles.actionTitle}>Share & Earn</Text>
                      <Text style={styles.actionSubtitle}>Invite friends to unlock discounts</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
                  </TouchableOpacity>
                </>
              )}
            </View>
          </View>

          {/* Recent Activity */}
          {userPledges.length > 0 && (
            <View style={styles.activitySection}>
              <Text style={styles.sectionTitle}>Recent Activity</Text>
              {userPledges.slice(0, 3).map((pledge) => (
                <View key={pledge.id} style={styles.activityItem}>
                  <View style={styles.activityIcon}>
                    <Ionicons
                      name={pledge.status === 'active' ? 'checkmark-circle' :
                            pledge.status === 'converted' ? 'home' : 'close-circle'}
                      size={20}
                      color={pledge.status === 'active' ? '#10B981' :
                             pledge.status === 'converted' ? '#007AFF' : '#EF4444'}
                    />
                  </View>
                  <View style={styles.activityContent}>
                    <Text style={styles.activityTitle}>
                      {pledge.status === 'active' ? 'Pledged to' :
                       pledge.status === 'converted' ? 'Converted pledge for' : 'Cancelled pledge for'}
                    </Text>
                    <Text style={styles.activitySubtitle}>
                      {pledge.floor_plan?.apartment?.name} - {pledge.floor_plan?.name}
                    </Text>
                    <Text style={styles.activityDate}>
                      {new Date(pledge.created_at).toLocaleDateString()}
                    </Text>
                  </View>
                </View>
              ))}
              {userPledges.length > 3 && (
                <TouchableOpacity style={styles.viewAllButton}>
                  <Text style={styles.viewAllText}>View All Activity</Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          {/* Profile Form */}
          <View style={styles.formSection}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Profile Information</Text>
              <TouchableOpacity
                style={styles.editButton}
                onPress={handleEditToggle}
                disabled={loading}
              >
                <Ionicons
                  name={isEditing ? 'close' : 'pencil'}
                  size={20}
                  color="#007AFF"
                />
              </TouchableOpacity>
            </View>

            {/* Full Name Field */}
            <View style={styles.fieldContainer}>
              <Text style={styles.fieldLabel}>Full Name</Text>
              {isEditing ? (
                <Controller
                  control={control}
                  name="fullName"
                  rules={{
                    required: 'Full name is required',
                    minLength: {
                      value: 2,
                      message: 'Full name must be at least 2 characters'
                    }
                  }}
                  render={({ field: { onChange, onBlur, value } }) => (
                    <TextInput
                      style={[styles.input, errors.fullName && styles.inputError]}
                      placeholder="Enter your full name"
                      placeholderTextColor="#9CA3AF"
                      value={value}
                      onChangeText={onChange}
                      onBlur={onBlur}
                      autoCorrect={false}
                      editable={!loading}
                    />
                  )}
                />
              ) : (
                <Text style={styles.fieldValue}>{profile.full_name}</Text>
              )}
              {errors.fullName && (
                <Text style={styles.errorText}>{errors.fullName.message}</Text>
              )}
            </View>

            {/* Email Field (Read-only) */}
            <View style={styles.fieldContainer}>
              <Text style={styles.fieldLabel}>Email</Text>
              <Text style={styles.fieldValue}>{profile.email}</Text>
              <Text style={styles.fieldHint}>
                Email cannot be changed. Contact support if needed.
              </Text>
            </View>

            {/* Role Field (Read-only) */}
            <View style={styles.fieldContainer}>
              <Text style={styles.fieldLabel}>Role</Text>
              <Text style={styles.fieldValue}>
                {profile.role === 'manager' ? 'Manager' : 'Student'}
              </Text>
              <Text style={styles.fieldHint}>
                Contact support to change your role.
              </Text>
            </View>

            {/* Update Button */}
            {isEditing && (
              <TouchableOpacity
                style={[styles.updateButton, loading && styles.updateButtonDisabled]}
                onPress={handleSubmit(onSubmit)}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.updateButtonText}>Update Profile</Text>
                )}
              </TouchableOpacity>
            )}
          </View>

          {/* Account Actions */}
          <View style={styles.accountSection}>
            <Text style={styles.sectionTitle}>Account Settings</Text>

            <TouchableOpacity style={styles.settingsButton}>
              <Ionicons name="notifications-outline" size={24} color="#6B7280" />
              <Text style={styles.settingsButtonText}>Notifications</Text>
              <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
            </TouchableOpacity>

            <TouchableOpacity style={styles.settingsButton}>
              <Ionicons name="shield-outline" size={24} color="#6B7280" />
              <Text style={styles.settingsButtonText}>Privacy & Security</Text>
              <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
            </TouchableOpacity>

            <TouchableOpacity style={styles.settingsButton}>
              <Ionicons name="help-circle-outline" size={24} color="#6B7280" />
              <Text style={styles.settingsButtonText}>Help & Support</Text>
              <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
            </TouchableOpacity>

            <TouchableOpacity style={styles.signOutButton} onPress={handleSignOut}>
              <Ionicons name="log-out-outline" size={24} color="#EF4444" />
              <Text style={styles.signOutButtonText}>Sign Out</Text>
            </TouchableOpacity>
          </View>

          {/* Account Info */}
          <View style={styles.infoSection}>
            <Text style={styles.infoText}>
              Member since: {new Date(profile.created_at).toLocaleDateString()}
            </Text>
            <Text style={styles.infoText}>
              User ID: {profile.id.slice(0, 8)}...
            </Text>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  scrollContainer: {
    flexGrow: 1,
    paddingVertical: 20,
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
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
    color: '#6B7280',
  },
  header: {
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 24,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  avatarContainer: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#f0f8ff',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  name: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 4,
  },
  email: {
    fontSize: 16,
    color: '#6B7280',
    marginBottom: 12,
  },
  roleBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  roleText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  formSection: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
  },
  editButton: {
    padding: 8,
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
  fieldValue: {
    fontSize: 16,
    color: '#1F2937',
    paddingVertical: 12,
  },
  fieldHint: {
    fontSize: 12,
    color: '#9CA3AF',
    marginTop: 4,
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
  updateButton: {
    backgroundColor: '#007AFF',
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 10,
  },
  updateButtonDisabled: {
    backgroundColor: '#9CA3AF',
  },
  updateButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  actionsSection: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  statsSection: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 16,
  },
  statCard: {
    flex: 1,
    minWidth: (width - 80) / 2 - 6,
    backgroundColor: '#f8f9fa',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: '#6B7280',
    textAlign: 'center',
  },
  savingsCard: {
    backgroundColor: '#F0FDF4',
    borderRadius: 8,
    padding: 16,
    marginTop: 16,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  savingsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  savingsTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#065F46',
    marginLeft: 8,
  },
  savingsAmount: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#10B981',
    marginBottom: 4,
  },
  savingsNote: {
    fontSize: 12,
    color: '#047857',
  },
  quickActionsSection: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  actionsList: {
    marginTop: 16,
  },
  quickActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  actionIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#f8f9fa',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  actionContent: {
    flex: 1,
  },
  actionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 2,
  },
  actionSubtitle: {
    fontSize: 14,
    color: '#6B7280',
  },
  activitySection: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  activityItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  activityIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#f8f9fa',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  activityContent: {
    flex: 1,
  },
  activityTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 2,
  },
  activitySubtitle: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 2,
  },
  activityDate: {
    fontSize: 12,
    color: '#9CA3AF',
  },
  viewAllButton: {
    paddingVertical: 12,
    alignItems: 'center',
  },
  viewAllText: {
    fontSize: 14,
    color: '#007AFF',
    fontWeight: '600',
  },
  accountSection: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  settingsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  settingsButtonText: {
    fontSize: 16,
    color: '#374151',
    marginLeft: 12,
    flex: 1,
  },
  signOutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    marginTop: 8,
  },
  signOutButtonText: {
    fontSize: 16,
    color: '#EF4444',
    marginLeft: 12,
    fontWeight: '500',
  },
  infoSection: {
    alignItems: 'center',
    marginTop: 10,
  },
  infoText: {
    fontSize: 12,
    color: '#9CA3AF',
    marginBottom: 4,
  },
});