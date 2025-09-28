import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createStackNavigator } from '@react-navigation/stack';
import { Ionicons } from '@expo/vector-icons';

import { HomeScreen } from '../screens/main/HomeScreen';
import { ApartmentListScreen } from '../screens/main/ApartmentListScreen';
import { ApartmentDetailScreen } from '../screens/main/ApartmentDetailScreen';
import { PledgeManagementScreen } from '../screens/main/PledgeManagementScreen';
import { ProfileScreen } from '../screens/main/ProfileScreen';
import { DashboardScreen } from '../screens/main/DashboardScreen';
import { ApartmentManagementScreen } from '../screens/manager/ApartmentManagementScreen';
import { FloorPlanManagementScreen } from '../screens/manager/FloorPlanManagementScreen';
import { StudentAnalyticsScreen } from '../screens/manager/StudentAnalyticsScreen';
import { ReferralManagementScreen } from '../screens/manager/ReferralManagementScreen';
import { useAuth } from '../services/AuthContext';

export type MainStackParamList = {
  HomeTabs: { screen?: keyof TabParamList } | undefined;
  ManagerTabs: { screen?: keyof ManagerTabParamList } | undefined;
  ApartmentDetail: { apartmentId: string };
  Dashboard: undefined;
  ApartmentManagement: undefined;
  FloorPlanManagement: undefined;
  StudentAnalytics: undefined;
  ReferralManagement: undefined;
};

export type TabParamList = {
  Home: undefined;
  Apartments: undefined;
  Pledges: undefined;
  Profile: undefined;
};

export type ManagerTabParamList = {
  Dashboard: undefined;
  ApartmentManagement: undefined;
  FloorPlanManagement: undefined;
  StudentAnalytics: undefined;
  ReferralManagement: undefined;
};

const Stack = createStackNavigator<MainStackParamList>();
const Tab = createBottomTabNavigator<TabParamList>();
const ManagerTab = createBottomTabNavigator<ManagerTabParamList>();

function TabNavigator() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ focused, color, size }) => {
          let iconName: keyof typeof Ionicons.glyphMap;

          if (route.name === 'Home') {
            iconName = focused ? 'home' : 'home-outline';
          } else if (route.name === 'Apartments') {
            iconName = focused ? 'business' : 'business-outline';
          } else if (route.name === 'Pledges') {
            iconName = focused ? 'heart' : 'heart-outline';
          } else if (route.name === 'Profile') {
            iconName = focused ? 'person' : 'person-outline';
          } else {
            iconName = 'help-outline';
          }

          return <Ionicons name={iconName} size={size} color={color} />;
        },
        tabBarActiveTintColor: '#007AFF',
        tabBarInactiveTintColor: 'gray',
        headerShown: true,
        headerStyle: {
          backgroundColor: '#007AFF',
        },
        headerTintColor: '#fff',
        headerTitleStyle: {
          fontWeight: 'bold',
        },
      })}
    >
      <Tab.Screen
        name="Home"
        component={HomeScreen}
        options={{ title: 'Housen' }}
      />
      <Tab.Screen
        name="Apartments"
        component={ApartmentListScreen}
        options={{ title: 'Browse' }}
      />
      <Tab.Screen
        name="Pledges"
        component={PledgeManagementScreen}
        options={{ title: 'My Pledges' }}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileScreen}
        options={{ title: 'Profile' }}
      />
    </Tab.Navigator>
  );
}

function ManagerTabNavigator() {
  return (
    <ManagerTab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ focused, color, size }) => {
          let iconName: keyof typeof Ionicons.glyphMap;

          if (route.name === 'Dashboard') {
            iconName = focused ? 'analytics' : 'analytics-outline';
          } else if (route.name === 'ApartmentManagement') {
            iconName = focused ? 'business' : 'business-outline';
          } else if (route.name === 'FloorPlanManagement') {
            iconName = focused ? 'layers' : 'layers-outline';
          } else if (route.name === 'StudentAnalytics') {
            iconName = focused ? 'people' : 'people-outline';
          } else if (route.name === 'ReferralManagement') {
            iconName = focused ? 'share' : 'share-outline';
          } else {
            iconName = 'help-outline';
          }

          return <Ionicons name={iconName} size={size} color={color} />;
        },
        tabBarActiveTintColor: '#007AFF',
        tabBarInactiveTintColor: 'gray',
        headerShown: true,
        headerStyle: {
          backgroundColor: '#007AFF',
        },
        headerTintColor: '#fff',
        headerTitleStyle: {
          fontWeight: 'bold',
        },
        tabBarLabelStyle: {
          fontSize: 10,
        },
      })}
    >
      <ManagerTab.Screen
        name="Dashboard"
        component={DashboardScreen}
        options={{ title: 'Dashboard' }}
      />
      <ManagerTab.Screen
        name="ApartmentManagement"
        component={ApartmentManagementScreen}
        options={{ title: 'Apartments' }}
      />
      <ManagerTab.Screen
        name="FloorPlanManagement"
        component={FloorPlanManagementScreen}
        options={{ title: 'Floor Plans' }}
      />
      <ManagerTab.Screen
        name="StudentAnalytics"
        component={StudentAnalyticsScreen}
        options={{ title: 'Analytics' }}
      />
      <ManagerTab.Screen
        name="ReferralManagement"
        component={ReferralManagementScreen}
        options={{ title: 'Referrals' }}
      />
    </ManagerTab.Navigator>
  );
}

export function MainNavigator() {
  const { profile } = useAuth();
  const isManager = profile?.role === 'manager';

  return (
    <Stack.Navigator>
      {isManager ? (
        <Stack.Screen
          name="ManagerTabs"
          component={ManagerTabNavigator}
          options={{ headerShown: false }}
        />
      ) : (
        <Stack.Screen
          name="HomeTabs"
          component={TabNavigator}
          options={{ headerShown: false }}
        />
      )}
      <Stack.Screen
        name="ApartmentDetail"
        component={ApartmentDetailScreen}
        options={{
          title: 'Apartment Details',
          headerStyle: {
            backgroundColor: '#007AFF',
          },
          headerTintColor: '#fff'
        }}
      />
      {/* Legacy Dashboard route for backwards compatibility */}
      <Stack.Screen
        name="Dashboard"
        component={DashboardScreen}
        options={{
          title: 'Manager Dashboard',
          headerStyle: {
            backgroundColor: '#007AFF',
          },
          headerTintColor: '#fff'
        }}
      />
      <Stack.Screen
        name="ApartmentManagement"
        component={ApartmentManagementScreen}
        options={{
          title: 'Apartment Management',
          headerStyle: {
            backgroundColor: '#007AFF',
          },
          headerTintColor: '#fff'
        }}
      />
      <Stack.Screen
        name="FloorPlanManagement"
        component={FloorPlanManagementScreen}
        options={{
          title: 'Floor Plan Management',
          headerStyle: {
            backgroundColor: '#007AFF',
          },
          headerTintColor: '#fff'
        }}
      />
      <Stack.Screen
        name="StudentAnalytics"
        component={StudentAnalyticsScreen}
        options={{
          title: 'Student Analytics',
          headerStyle: {
            backgroundColor: '#007AFF',
          },
          headerTintColor: '#fff'
        }}
      />
      <Stack.Screen
        name="ReferralManagement"
        component={ReferralManagementScreen}
        options={{
          title: 'Referral Management',
          headerStyle: {
            backgroundColor: '#007AFF',
          },
          headerTintColor: '#fff'
        }}
      />
    </Stack.Navigator>
  );
}