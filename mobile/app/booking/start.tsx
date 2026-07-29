/**
 * /booking/start — invisible router.
 * - If not signed in → redirect to /auth/welcome
 * - If serviceId only → /booking/select-therapist
 * - If therapistId only → /booking/select-service
 * - If both → skip to /booking/duration-mode
 */
import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { useAuth } from '@/src/auth';
import { saveSelection } from '@/src/bookingStore';
import { colors } from '@/src/theme';

export default function BookingStart() {
  const { serviceId, therapistId } = useLocalSearchParams<{
    serviceId?: string;
    therapistId?: string;
  }>();
  const router = useRouter();
  const { signedIn, hydrated, user } = useAuth();

  useEffect(() => {
    if (!hydrated) return;
    if (!signedIn) {
      router.replace('/auth/welcome' as any);
      return;
    }
    // Therapists cannot book — send them home.
    if (user?.role === 'therapist') {
      router.replace('/(tabs)');
      return;
    }
    (async () => {
      await saveSelection({ serviceId: serviceId as string | undefined, therapistId: therapistId as string | undefined });
      if (serviceId && therapistId) {
        router.replace(
          `/booking/duration-mode?serviceId=${encodeURIComponent(serviceId as string)}&therapistId=${encodeURIComponent(therapistId as string)}` as any,
        );
      } else if (serviceId) {
        router.replace(`/booking/select-therapist?serviceId=${encodeURIComponent(serviceId as string)}` as any);
      } else if (therapistId) {
        router.replace(`/booking/select-service?therapistId=${encodeURIComponent(therapistId as string)}` as any);
      } else {
        // Neither — pick service first from the Services tab.
        router.replace('/(tabs)/services' as any);
      }
    })();
  }, [hydrated, signedIn, serviceId, therapistId, router, user]);

  return (
    <View style={styles.wrap} testID="booking-start-router">
      <ActivityIndicator color={colors.ink} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFF5E1' },
});
