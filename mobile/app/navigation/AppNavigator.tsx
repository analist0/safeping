/**
 * Navigation configuration for SafePing Mobile App
 * Dynamically routes to Onboarding or Main based on stored auth state.
 */

import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';

import HomeScreen from '../screens/HomeScreen';
import AlertScreen from '../screens/AlertScreen';
import FamilyDashboardScreen from '../screens/FamilyDashboardScreen';
import PanicButtonScreen from '../screens/PanicButtonScreen';
import OnboardingScreen from '../screens/OnboardingScreen';
import EventsScreen from '../screens/EventsScreen';
import { isOnboardingComplete, getUserId } from '../services/storageService';

export type RootStackParamList = {
  Main: undefined;
  Onboarding: undefined;
  AlertDetail: { alertId: number };
};

export type MainTabParamList = {
  Home: undefined;
  Family: undefined;
  Panic: undefined;
  Alerts: undefined;
  Events: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<MainTabParamList>();

function TabIcon({ label, focused }: { label: string; focused: boolean }) {
  const icons: Record<string, string> = {
    Home: '🏠',
    Family: '👨‍👩‍👧‍👦',
    Panic: '🆘',
    Alerts: '🔔',
    Events: '📋',
  };

  return (
    <View style={[styles.iconContainer, focused && styles.iconContainerFocused]}>
      <Text style={styles.icon}>{icons[label] || '📍'}</Text>
    </View>
  );
}

function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ focused }) => <TabIcon label={route.name} focused={focused} />,
        tabBarActiveTintColor: '#dc2626',
        tabBarInactiveTintColor: 'gray',
        headerStyle: { backgroundColor: '#dc2626' },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: 'bold' },
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} options={{ title: 'My Status' }} />
      <Tab.Screen name="Family" component={FamilyDashboardScreen} options={{ title: 'Family' }} />
      <Tab.Screen
        name="Panic"
        component={PanicButtonScreen}
        options={{ title: 'Panic', tabBarStyle: { backgroundColor: '#fef2f2' } }}
      />
      <Tab.Screen name="Alerts" component={AlertScreen} options={{ title: 'Alerts' }} />
      <Tab.Screen name="Events" component={EventsScreen} options={{ title: 'Events' }} />
    </Tab.Navigator>
  );
}

export default function AppNavigator() {
  const [authState, setAuthState] = useState<'loading' | 'onboarding' | 'app'>('loading');

  useEffect(() => {
    async function checkAuth() {
      const complete = await isOnboardingComplete();
      const userId = await getUserId();
      // Show onboarding if not completed or user_id missing
      setAuthState(complete && userId !== null ? 'app' : 'onboarding');
    }
    checkAuth();
  }, []);

  if (authState === 'loading') {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#dc2626" />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {authState === 'onboarding' ? (
          <>
            <Stack.Screen name="Onboarding" component={OnboardingScreen} />
            <Stack.Screen name="Main" component={MainTabs} />
          </>
        ) : (
          <Stack.Screen name="Main" component={MainTabs} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f9fafb',
  },
  iconContainer: {
    padding: 8,
    borderRadius: 20,
  },
  iconContainerFocused: {
    backgroundColor: '#fee2e2',
  },
  icon: {
    fontSize: 24,
  },
});
