/**
 * Onboarding Screen — user registration, login, and family setup.
 * After completing onboarding, stores JWT + user data locally.
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { userAPI, familyAPI, authAPI } from '../services/api';
import * as storage from '../services/storageService';
import * as notification from '../services/notificationService';
import { RootStackParamList } from '../navigation/AppNavigator';

type Step = 'welcome' | 'register' | 'family' | 'join' | 'complete';
type Nav = NativeStackNavigationProp<RootStackParamList>;

export default function OnboardingScreen() {
  const navigation = useNavigation<Nav>();
  const [step, setStep] = useState<Step>('welcome');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [familyName, setFamilyName] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [userId, setUserId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleRegister() {
    if (!name.trim() || !phone.trim()) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }
    setLoading(true);
    try {
      const deviceToken = await notification.registerForPushNotifications();

      // 1. Register user
      const registerResult = await userAPI.register({
        name: name.trim(),
        phone: phone.trim(),
        device_token: deviceToken || undefined,
      });

      if (!registerResult.success) throw new Error('Registration failed');

      const uid = registerResult.user.id;
      setUserId(uid);

      // 2. Login to get JWT
      const loginResult = await authAPI.login({
        phone: phone.trim(),
        device_token: deviceToken || undefined,
      });

      // 3. Store everything
      await storage.storeUserData(uid, registerResult.user.name, phone.trim());
      await storage.storeAuthToken(loginResult.access_token);
      if (deviceToken) await storage.storeDeviceToken(deviceToken);

      setStep('family');
    } catch (error: any) {
      const detail = error.response?.data?.detail || error.message || 'Registration failed';
      Alert.alert('Error', detail);
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateFamily() {
    if (!familyName.trim()) {
      Alert.alert('Error', 'Please enter a family name');
      return;
    }
    setLoading(true);
    try {
      // familyAPI.create no longer needs admin_user_id — JWT handles it
      const result = await familyAPI.create(familyName.trim());
      if (result.success) {
        await storage.storeFamilyId(result.family.id);
        await storage.markOnboardingComplete();
        setStep('complete');
      }
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'Failed to create family');
    } finally {
      setLoading(false);
    }
  }

  async function handleJoinFamily() {
    if (!inviteCode.trim()) {
      Alert.alert('Error', 'Please enter an invite code');
      return;
    }
    setLoading(true);
    try {
      const result = await familyAPI.joinByCode(inviteCode.trim().toUpperCase());
      if (result.success) {
        await storage.storeFamilyId(result.family.id);
        await storage.markOnboardingComplete();
        setStep('complete');
      }
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'Invalid invite code');
    } finally {
      setLoading(false);
    }
  }

  function renderWelcome() {
    return (
      <View style={styles.stepContainer}>
        <Text style={styles.emoji}>🛡️</Text>
        <Text style={styles.title}>Welcome to SafePing</Text>
        <Text style={styles.description}>
          Stay connected with your family during emergencies. Get instant notifications and see everyone's safety status in real-time.
        </Text>
        <TouchableOpacity style={styles.button} onPress={() => setStep('register')}>
          <Text style={styles.buttonText}>Get Started</Text>
        </TouchableOpacity>
      </View>
    );
  }

  function renderRegister() {
    return (
      <View style={styles.stepContainer}>
        <Text style={styles.emoji}>👤</Text>
        <Text style={styles.title}>Create Your Account</Text>
        <Text style={styles.description}>Enter your details to get started</Text>

        <TextInput
          style={styles.input}
          placeholder="Your Name"
          value={name}
          onChangeText={setName}
          autoCapitalize="words"
        />
        <TextInput
          style={styles.input}
          placeholder="Phone Number"
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
        />

        {loading ? (
          <ActivityIndicator size="large" color="#dc2626" />
        ) : (
          <TouchableOpacity style={styles.button} onPress={handleRegister}>
            <Text style={styles.buttonText}>Continue</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity style={styles.backButton} onPress={() => setStep('welcome')}>
          <Text style={styles.backButtonText}>Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  function renderFamily() {
    return (
      <View style={styles.stepContainer}>
        <Text style={styles.emoji}>👨‍👩‍👧‍👦</Text>
        <Text style={styles.title}>Set Up Your Family</Text>
        <Text style={styles.description}>Create a new family group or join an existing one</Text>

        <TextInput
          style={styles.input}
          placeholder="Family Name (e.g., Smith Family)"
          value={familyName}
          onChangeText={setFamilyName}
          autoCapitalize="words"
        />

        {loading ? (
          <ActivityIndicator size="large" color="#dc2626" />
        ) : (
          <>
            <TouchableOpacity style={styles.button} onPress={handleCreateFamily}>
              <Text style={styles.buttonText}>Create Family</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.secondaryButton} onPress={() => setStep('join')}>
              <Text style={styles.secondaryButtonText}>Join with Invite Code</Text>
            </TouchableOpacity>
          </>
        )}
        <TouchableOpacity style={styles.backButton} onPress={() => setStep('register')}>
          <Text style={styles.backButtonText}>Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  function renderJoin() {
    return (
      <View style={styles.stepContainer}>
        <Text style={styles.emoji}>🔗</Text>
        <Text style={styles.title}>Join a Family</Text>
        <Text style={styles.description}>Enter the 6-character invite code shared by your family admin</Text>

        <TextInput
          style={[styles.input, styles.codeInput]}
          placeholder="ABC123"
          value={inviteCode}
          onChangeText={(t) => setInviteCode(t.toUpperCase())}
          autoCapitalize="characters"
          maxLength={6}
        />

        {loading ? (
          <ActivityIndicator size="large" color="#dc2626" />
        ) : (
          <TouchableOpacity style={styles.button} onPress={handleJoinFamily}>
            <Text style={styles.buttonText}>Join Family</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity style={styles.backButton} onPress={() => setStep('family')}>
          <Text style={styles.backButtonText}>Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  function renderComplete() {
    return (
      <View style={styles.stepContainer}>
        <Text style={styles.emoji}>✅</Text>
        <Text style={styles.title}>You're All Set!</Text>
        <Text style={styles.description}>SafePing is ready to keep your family connected during emergencies.</Text>

        <View style={styles.featureList}>
          <Text style={styles.feature}>📱 Real-time status updates</Text>
          <Text style={styles.feature}>🔔 Emergency alerts</Text>
          <Text style={styles.feature}>🆘 Panic button</Text>
          <Text style={styles.feature}>👨‍👩‍👧‍👦 Family dashboard</Text>
        </View>

        <TouchableOpacity style={styles.button} onPress={() => navigation.replace('Main')}>
          <Text style={styles.buttonText}>Start Using SafePing</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        {step === 'welcome' && renderWelcome()}
        {step === 'register' && renderRegister()}
        {step === 'family' && renderFamily()}
        {step === 'join' && renderJoin()}
        {step === 'complete' && renderComplete()}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f9fafb' },
  scrollContent: { flexGrow: 1, justifyContent: 'center', padding: 20 },
  stepContainer: { alignItems: 'center' },
  emoji: { fontSize: 64, marginBottom: 24 },
  title: { fontSize: 28, fontWeight: 'bold', color: '#1f2937', marginBottom: 12, textAlign: 'center' },
  description: { fontSize: 16, color: '#6b7280', textAlign: 'center', marginBottom: 32, lineHeight: 24 },
  input: {
    width: '100%',
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    fontSize: 16,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  codeInput: {
    textAlign: 'center',
    fontSize: 24,
    fontWeight: 'bold',
    letterSpacing: 8,
  },
  button: {
    width: '100%',
    backgroundColor: '#dc2626',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginBottom: 12,
  },
  buttonText: { color: 'white', fontSize: 18, fontWeight: '600' },
  secondaryButton: {
    width: '100%',
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#dc2626',
    marginBottom: 12,
  },
  secondaryButtonText: { color: '#dc2626', fontSize: 16, fontWeight: '600' },
  backButton: { marginTop: 16 },
  backButtonText: { color: '#6b7280', fontSize: 16 },
  featureList: { width: '100%', backgroundColor: 'white', borderRadius: 12, padding: 20, marginBottom: 24 },
  feature: { fontSize: 16, color: '#374151', marginBottom: 12 },
});
