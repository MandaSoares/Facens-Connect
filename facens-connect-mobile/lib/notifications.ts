import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { supabase } from '@/lib/supabase';

export async function registerPushTokenForCurrentUser() {
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    const user = sessionData.session?.user;

    if (!user) {
      return { ok: false, reason: 'no_user' as const };
    }

    if (!Device.isDevice) {
      return { ok: false, reason: 'not_device' as const };
    }

    if (Constants.executionEnvironment === 'storeClient') {
      return { ok: false, reason: 'expo_go_unsupported' as const };
    }

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const permission = await Notifications.requestPermissionsAsync();
      finalStatus = permission.status;
    }

    if (finalStatus !== 'granted') {
      return { ok: false, reason: 'permission_denied' as const };
    }

    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ??
      Constants.easConfig?.projectId ??
      process.env.EXPO_PUBLIC_EAS_PROJECT_ID;

    if (!projectId) {
      return { ok: false, reason: 'missing_project_id' as const };
    }

    const tokenResponse = await Notifications.getExpoPushTokenAsync({ projectId });
    const token = tokenResponse.data;

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'default',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#2463EB',
      });
    }

    const { error } = await supabase.from('device_push_tokens').upsert(
      {
        user_id: user.id,
        token,
        platform: Platform.OS,
        device_name: Device.modelName ?? 'unknown',
      },
      { onConflict: 'token' }
    );

    if (error) {
      return { ok: false, reason: 'db_error' as const, details: error.message };
    }

    return { ok: true, token };
  } catch (error) {
    return {
      ok: false,
      reason: 'unexpected_error' as const,
      details: error instanceof Error ? error.message : 'unknown error',
    };
  }
}
