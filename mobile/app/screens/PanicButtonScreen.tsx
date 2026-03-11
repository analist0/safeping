/**
 * Panic Button Screen - Emergency help signal
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Modal,
} from 'react-native';
import { statusAPI } from '../services/api';
import * as storage from '../services/storageService';
import * as location from '../services/locationService';

export default function PanicButtonScreen() {
  const [pressed, setPressed] = useState(false);
  const [sending, setSending] = useState(false);
  const [userId, setUserId] = useState<number | null>(null);
  const [userName, setUserName] = useState<string | null>(null);
  const [showConfirm, setShowConfirm] = useState(false);
  const [lastPanicTime, setLastPanicTime] = useState<number | null>(null);

  useEffect(() => {
    loadUserData();
  }, []);

  async function loadUserData() {
    const id = await storage.getUserId();
    const name = await storage.getUserName();
    setUserId(id);
    setUserName(name);
  }

  async function handlePanicPress() {
    if (!userId) {
      Alert.alert(
        'Not Registered',
        'Please complete registration first.',
        [{ text: 'OK' }]
      );
      return;
    }

    // Cooldown check - prevent multiple triggers within 60 seconds
    if (lastPanicTime) {
      const elapsed = Date.now() - lastPanicTime;
      if (elapsed < 60000) { // 60 seconds cooldown
        const remaining = Math.ceil((60000 - elapsed) / 1000);
        Alert.alert(
          'Please Wait',
          `Panic button cooldown active. Please wait ${remaining} seconds.`,
          [{ text: 'OK' }]
        );
        return;
      }
    }

    setShowConfirm(true);
  }

  async function confirmPanic() {
    setShowConfirm(false);
    setSending(true);

    try {
      // Record panic time for cooldown
      setLastPanicTime(Date.now());

      // Get current location
      const locationData = await location.getCurrentLocation();

      // user_id omitted — JWT identifies the user
      const result = await statusAPI.triggerPanic({
        latitude: locationData?.latitude ?? undefined,
        longitude: locationData?.longitude ?? undefined,
        location: locationData
          ? `${locationData.latitude},${locationData.longitude}`
          : undefined,
        notes: 'PANIC BUTTON TRIGGERED FROM MOBILE APP',
      });

      if (result.success) {
        setPressed(true);
        Alert.alert(
          '🆘 Help Request Sent!',
          `Your family has been notified.${
            result.notifications_sent > 0
              ? ` ${result.notifications_sent} notifications sent.`
              : ''
          }`,
          [
            {
              text: 'I\'m Safe Now',
              onPress: async () => {
                await statusAPI.update({
                  status: 'SAFE',
                  notes: 'Panic resolved - user is safe',
                });
                setPressed(false);
              },
            },
          ]
        );
      }
    } catch (error) {
      console.error('Error triggering panic:', error);
      Alert.alert(
        'Error',
        'Failed to send panic alert. Please try again or call emergency services.',
        [{ text: 'OK' }]
      );
    } finally {
      setSending(false);
    }
  }

  function cancelPanic() {
    setShowConfirm(false);
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Emergency Help</Text>
        <Text style={styles.subtitle}>
          Press the button below to send an immediate help request to your family
        </Text>
      </View>

      <View style={styles.buttonContainer}>
        <TouchableOpacity
          style={[
            styles.panicButton,
            pressed && styles.panicButtonPressed,
            sending && styles.panicButtonSending,
          ]}
          onPress={handlePanicPress}
          disabled={sending || pressed}
          activeOpacity={0.8}
        >
          {sending ? (
            <ActivityIndicator size="large" color="white" />
          ) : pressed ? (
            <Text style={styles.panicIconSent}>✅</Text>
          ) : (
            <>
              <Text style={styles.panicIcon}>🆘</Text>
              <Text style={styles.panicText}>PANIC</Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      {pressed && (
        <View style={styles.sentContainer}>
          <Text style={styles.sentTitle}>Help Request Active</Text>
          <Text style={styles.sentText}>
            Your family has been notified of your emergency.
          </Text>
          <TouchableOpacity
            style={styles.cancelButton}
            onPress={async () => {
              await statusAPI.update({
                  status: 'SAFE',
                  notes: 'Panic resolved by user',
                });
              setPressed(false);
            }}
          >
            <Text style={styles.cancelButtonText}>I'm Safe Now</Text>
          </TouchableOpacity>
        </View>
      )}

      <View style={styles.infoContainer}>
        <Text style={styles.infoTitle}>⚠️ When to use this:</Text>
        <Text style={styles.infoText}>
          • You're in immediate danger
        </Text>
        <Text style={styles.infoText}>
          • You need urgent assistance
        </Text>
        <Text style={styles.infoText}>
          • Emergency situation requiring help
        </Text>
      </View>

      <View style={styles.warningContainer}>
        <Text style={styles.warningText}>
          ⚠️ This will immediately notify all your family members with your location.
        </Text>
      </View>

      {/* Confirmation Modal */}
      <Modal
        visible={showConfirm}
        transparent
        animationType="fade"
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalIcon}>🚨</Text>
            <Text style={styles.modalTitle}>Confirm Emergency</Text>
            <Text style={styles.modalText}>
              Are you sure you want to send a panic alert to your family?
            </Text>
            <Text style={styles.modalWarning}>
              This will notify all family members immediately.
            </Text>
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonCancel]}
                onPress={cancelPanic}
              >
                <Text style={styles.modalButtonTextCancel}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonConfirm]}
                onPress={confirmPanic}
              >
                <Text style={styles.modalButtonTextConfirm}>Send Alert</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fef2f2',
    padding: 20,
  },
  header: {
    alignItems: 'center',
    marginBottom: 40,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#dc2626',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
    lineHeight: 20,
  },
  buttonContainer: {
    alignItems: 'center',
    marginBottom: 40,
  },
  panicButton: {
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: '#dc2626',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#dc2626',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 8,
    elevation: 8,
  },
  panicButtonPressed: {
    backgroundColor: '#22c55e',
    shadowColor: '#22c55e',
  },
  panicButtonSending: {
    opacity: 0.7,
  },
  panicIcon: {
    fontSize: 60,
  },
  panicIconSent: {
    fontSize: 60,
  },
  panicText: {
    color: 'white',
    fontSize: 24,
    fontWeight: 'bold',
    marginTop: 8,
  },
  sentContainer: {
    backgroundColor: 'white',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    marginBottom: 20,
  },
  sentTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#22c55e',
    marginBottom: 8,
  },
  sentText: {
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
    marginBottom: 16,
  },
  cancelButton: {
    backgroundColor: '#f3f4f6',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  cancelButtonText: {
    color: '#374151',
    fontSize: 16,
    fontWeight: '600',
  },
  infoContainer: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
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
  warningContainer: {
    backgroundColor: '#fef3c7',
    borderRadius: 12,
    padding: 16,
  },
  warningText: {
    fontSize: 14,
    color: '#92400e',
    textAlign: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: 'white',
    borderRadius: 16,
    padding: 24,
    width: '100%',
    maxWidth: 350,
    alignItems: 'center',
  },
  modalIcon: {
    fontSize: 48,
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 12,
  },
  modalText: {
    fontSize: 16,
    color: '#6b7280',
    textAlign: 'center',
    marginBottom: 16,
  },
  modalWarning: {
    fontSize: 14,
    color: '#dc2626',
    textAlign: 'center',
    marginBottom: 24,
    fontWeight: '500',
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  modalButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  modalButtonCancel: {
    backgroundColor: '#f3f4f6',
  },
  modalButtonConfirm: {
    backgroundColor: '#dc2626',
  },
  modalButtonTextCancel: {
    color: '#374151',
    fontSize: 16,
    fontWeight: '600',
  },
  modalButtonTextConfirm: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
});
