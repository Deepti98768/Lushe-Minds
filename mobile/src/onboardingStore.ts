/**
 * Onboarding state — persists in AsyncStorage so we only show it on first app open.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'lm.onboarding.seen.v1';

export async function hasSeenOnboarding(): Promise<boolean> {
  try {
    const v = await AsyncStorage.getItem(KEY);
    return v === 'true';
  } catch {
    return false;
  }
}

export async function markOnboardingSeen(): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, 'true');
  } catch {
    /* no-op */
  }
}

export async function resetOnboardingForTesting(): Promise<void> {
  try {
    await AsyncStorage.removeItem(KEY);
  } catch {
    /* no-op */
  }
}
