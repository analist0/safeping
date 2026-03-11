/**
 * Storage Service for SafePing Mobile App
 * Handles local data persistence using AsyncStorage.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

const KEYS = {
  USER_ID: '@safeping:user_id',
  USER_NAME: '@safeping:user_name',
  USER_PHONE: '@safeping:user_phone',
  FAMILY_ID: '@safeping:family_id',
  DEVICE_TOKEN: '@safeping:device_token',
  ONBOARDING_COMPLETE: '@safeping:onboarding_complete',
  AUTH_TOKEN: '@safeping:auth_token',
};

/**
 * Store user data
 */
export async function storeUserData(
  userId: number,
  name: string,
  phone: string
): Promise<void> {
  try {
    await AsyncStorage.multiSet([
      [KEYS.USER_ID, userId.toString()],
      [KEYS.USER_NAME, name],
      [KEYS.USER_PHONE, phone],
    ]);
  } catch (error) {
    console.error('Error storing user data:', error);
  }
}

/**
 * Get stored user ID
 */
export async function getUserId(): Promise<number | null> {
  try {
    const value = await AsyncStorage.getItem(KEYS.USER_ID);
    return value ? parseInt(value, 10) : null;
  } catch (error) {
    console.error('Error getting user ID:', error);
    return null;
  }
}

/**
 * Get stored user name
 */
export async function getUserName(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(KEYS.USER_NAME);
  } catch (error) {
    console.error('Error getting user name:', error);
    return null;
  }
}

/**
 * Get stored user phone
 */
export async function getUserPhone(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(KEYS.USER_PHONE);
  } catch (error) {
    console.error('Error getting user phone:', error);
    return null;
  }
}

/**
 * Get all user data
 */
export async function getAllUserData(): Promise<{
  userId: number | null;
  name: string | null;
  phone: string | null;
} | null> {
  try {
    const values = await AsyncStorage.multiGet([
      KEYS.USER_ID,
      KEYS.USER_NAME,
      KEYS.USER_PHONE,
    ]);

    const data = {
      userId: null as number | null,
      name: null as string | null,
      phone: null as string | null,
    };

    values.forEach(([key, value]) => {
      if (key === KEYS.USER_ID && value) {
        data.userId = parseInt(value, 10);
      } else if (key === KEYS.USER_NAME && value) {
        data.name = value;
      } else if (key === KEYS.USER_PHONE && value) {
        data.phone = value;
      }
    });

    return data;
  } catch (error) {
    console.error('Error getting all user data:', error);
    return null;
  }
}

/**
 * Store family ID
 */
export async function storeFamilyId(familyId: number): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.FAMILY_ID, familyId.toString());
  } catch (error) {
    console.error('Error storing family ID:', error);
  }
}

/**
 * Get stored family ID
 */
export async function getFamilyId(): Promise<number | null> {
  try {
    const value = await AsyncStorage.getItem(KEYS.FAMILY_ID);
    return value ? parseInt(value, 10) : null;
  } catch (error) {
    console.error('Error getting family ID:', error);
    return null;
  }
}

/**
 * Store device token
 */
export async function storeDeviceToken(token: string): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.DEVICE_TOKEN, token);
  } catch (error) {
    console.error('Error storing device token:', error);
  }
}

/**
 * Get stored device token
 */
export async function getDeviceToken(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(KEYS.DEVICE_TOKEN);
  } catch (error) {
    console.error('Error getting device token:', error);
    return null;
  }
}

/**
 * Store JWT auth token
 */
export async function storeAuthToken(token: string): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.AUTH_TOKEN, token);
  } catch (error) {
    console.error('Error storing auth token:', error);
  }
}

/**
 * Get stored JWT auth token
 */
export async function getAuthToken(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(KEYS.AUTH_TOKEN);
  } catch (error) {
    console.error('Error getting auth token:', error);
    return null;
  }
}

/**
 * Set user ID explicitly
 */
export async function setUserId(userId: number): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.USER_ID, userId.toString());
  } catch (error) {
    console.error('Error setting user ID:', error);
  }
}

/**
 * Set onboarding complete flag (bool)
 */
export async function setOnboardingComplete(value: boolean): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.ONBOARDING_COMPLETE, value ? 'true' : 'false');
  } catch (error) {
    console.error('Error setting onboarding complete:', error);
  }
}

/**
 * Mark onboarding as complete
 */
export async function markOnboardingComplete(): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.ONBOARDING_COMPLETE, 'true');
  } catch (error) {
    console.error('Error marking onboarding complete:', error);
  }
}

/**
 * Check if onboarding is complete
 */
export async function isOnboardingComplete(): Promise<boolean> {
  try {
    const value = await AsyncStorage.getItem(KEYS.ONBOARDING_COMPLETE);
    return value === 'true';
  } catch (error) {
    console.error('Error checking onboarding status:', error);
    return false;
  }
}

/**
 * Clear JWT token (logout without full reset)
 */
export async function clearAuthToken(): Promise<void> {
  try {
    await AsyncStorage.removeItem(KEYS.AUTH_TOKEN);
  } catch (error) {
    console.error('Error clearing auth token:', error);
  }
}

/**
 * Clear all stored data (logout)
 */
export async function clearAllData(): Promise<void> {
  try {
    await AsyncStorage.multiRemove(Object.values(KEYS));
  } catch (error) {
    console.error('Error clearing data:', error);
  }
}

/**
 * Clear user data only
 */
export async function clearUserData(): Promise<void> {
  try {
    await AsyncStorage.multiRemove([
      KEYS.USER_ID,
      KEYS.USER_NAME,
      KEYS.USER_PHONE,
      KEYS.DEVICE_TOKEN,
    ]);
  } catch (error) {
    console.error('Error clearing user data:', error);
  }
}

export default {
  storeUserData,
  getUserId,
  getUserName,
  getUserPhone,
  getAllUserData,
  storeFamilyId,
  getFamilyId,
  storeDeviceToken,
  getDeviceToken,
  markOnboardingComplete,
  isOnboardingComplete,
  clearAllData,
  clearUserData,
  KEYS,
};
