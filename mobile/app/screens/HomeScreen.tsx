/**
 * Home Screen - User's current safety status
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { statusAPI, StatusUpdateRequest } from '../services/api';
// user_id is now taken from JWT — not sent in body
import * as storage from '../services/storageService';
import * as location from '../services/locationService';

type UserStatus = 'SAFE' | 'NEED_HELP' | 'NO_RESPONSE';

export default function HomeScreen() {
  const [currentStatus, setCurrentStatus] = useState<UserStatus>('NO_RESPONSE');
  const [loading, setLoading] = useState(false);
  const [userId, setUserId] = useState<number | null>(null);
  const [userName, setUserName] = useState<string | null>(null);

  useEffect(() => {
    loadUserData();
  }, []);

  async function loadUserData() {
    const id = await storage.getUserId();
    const name = await storage.getUserName();
    setUserId(id);
    setUserName(name);

    if (id) {
      await loadCurrentStatus(id);
    }
  }

  async function loadCurrentStatus(id: number) {
    try {
      const result = await statusAPI.getHistory(id, 1);
      if (result.history.length > 0) {
        setCurrentStatus(result.history[0].status as UserStatus);
      }
    } catch (error) {
      console.error('Error loading status:', error);
    }
  }

  async function updateStatus(status: UserStatus) {
    if (!userId) {
      Alert.alert('Error', 'User not registered. Please complete onboarding.');
      return;
    }

    setLoading(true);

    try {
      // Get location if setting NEED_HELP status
      let locationData = null;
      if (status === 'NEED_HELP') {
        locationData = await location.getCurrentLocation();
      }

      // user_id omitted — JWT identifies the user
      const requestData: StatusUpdateRequest = {
        status,
        latitude: locationData?.latitude,
        longitude: locationData?.longitude,
        location: locationData
          ? `${locationData.latitude},${locationData.longitude}`
          : undefined,
        notes: status === 'NEED_HELP' ? 'User manually set NEED_HELP status' : undefined,
      };

      const result = await statusAPI.update(requestData);
      
      if (result.success) {
        setCurrentStatus(status);
        Alert.alert(
          'Status Updated',
          status === 'SAFE'
            ? "You're marked as safe. Stay vigilant!"
            : 'Help request sent. Your family has been notified.',
          [{ text: 'OK' }]
        );
      }
    } catch (error) {
      console.error('Error updating status:', error);
      Alert.alert('Error', 'Failed to update status. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  const getStatusColor = () => {
    switch (currentStatus) {
      case 'SAFE':
        return '#22c55e';
      case 'NEED_HELP':
        return '#dc2626';
      default:
        return '#6b7280';
    }
  };

  const getStatusMessage = () => {
    switch (currentStatus) {
      case 'SAFE':
        return "You're currently marked as safe";
      case 'NEED_HELP':
        return 'Help request is active';
      default:
        return 'No status set';
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.greeting}>
          Hello, {userName || 'User'}!
        </Text>
        <Text style={styles.subtitle}>Update your safety status</Text>
      </View>

      <View style={styles.statusCard}>
        <View
          style={[
            styles.statusIndicator,
            { backgroundColor: getStatusColor() },
          ]}
        />
        <Text style={styles.statusLabel}>Current Status</Text>
        <Text style={[styles.statusText, { color: getStatusColor() }]}>
          {currentStatus.replace('_', ' ')}
        </Text>
        <Text style={styles.statusMessage}>{getStatusMessage()}</Text>
      </View>

      {loading && <ActivityIndicator size="large" color="#dc2626" />}

      <View style={styles.buttonContainer}>
        <TouchableOpacity
          style={[styles.button, styles.safeButton]}
          onPress={() => updateStatus('SAFE')}
          disabled={loading}
        >
          <Text style={styles.buttonText}>✅ I'm Safe</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.button, styles.helpButton]}
          onPress={() => updateStatus('NEED_HELP')}
          disabled={loading}
        >
          <Text style={styles.buttonText}>🆘 Need Help</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.infoCard}>
        <Text style={styles.infoTitle}>ℹ️ Tips</Text>
        <Text style={styles.infoText}>
          • Update your status when you receive an emergency alert
        </Text>
        <Text style={styles.infoText}>
          • Use the Panic button for immediate help
        </Text>
        <Text style={styles.infoText}>
          • Check the Family tab to see everyone's status
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
    padding: 20,
  },
  header: {
    marginBottom: 20,
  },
  greeting: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#1f2937',
  },
  subtitle: {
    fontSize: 16,
    color: '#6b7280',
    marginTop: 4,
  },
  statusCard: {
    backgroundColor: 'white',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  statusIndicator: {
    width: 80,
    height: 80,
    borderRadius: 40,
    marginBottom: 16,
  },
  statusLabel: {
    fontSize: 14,
    color: '#6b7280',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  statusText: {
    fontSize: 32,
    fontWeight: 'bold',
    marginTop: 8,
  },
  statusMessage: {
    fontSize: 14,
    color: '#9ca3af',
    marginTop: 8,
  },
  buttonContainer: {
    gap: 12,
    marginBottom: 20,
  },
  button: {
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  safeButton: {
    backgroundColor: '#22c55e',
  },
  helpButton: {
    backgroundColor: '#dc2626',
  },
  buttonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: '600',
  },
  infoCard: {
    backgroundColor: '#f3f4f6',
    borderRadius: 12,
    padding: 16,
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  infoText: {
    fontSize: 14,
    color: '#6b7280',
    marginBottom: 4,
  },
});
