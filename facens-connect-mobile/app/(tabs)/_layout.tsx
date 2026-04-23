import { Tabs } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';

import { HapticTab } from '@/components/haptic-tab';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { isAdminEmail } from '@/lib/auth';
import { supabase } from '@/lib/supabase';

export default function TabLayout() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isStaffAccount, setIsStaffAccount] = useState(false);
  const [isAdminAccount, setIsAdminAccount] = useState(false);

  async function syncUserContext(session?: { user?: { id?: string; email?: string } } | null) {
    const userId = session?.user?.id;
    const userEmail = session?.user?.email ?? null;

    if (!userId) {
      setIsStaffAccount(false);
      setIsAdminAccount(false);
      return;
    }

    setIsAdminAccount(isAdminEmail(userEmail));

    const { data } = await supabase
      .from('profiles')
      .select('account_type')
      .eq('user_id', userId)
      .maybeSingle();

    setIsStaffAccount(data?.account_type === 'staff');
  }

  useEffect(() => {
    let mounted = true;

    void supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setIsLoggedIn(!!data.session);
      void syncUserContext(data.session);
    });

    const { data: authSubscription } = supabase.auth.onAuthStateChange((_event, session) => {
      setIsLoggedIn(!!session);
      void syncUserContext(session);
    });

    return () => {
      mounted = false;
      authSubscription.subscription.unsubscribe();
    };
  }, []);

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: '#2563eb',
        tabBarInactiveTintColor: isDark ? '#6b7280' : '#98a2b3',
        headerShown: false,
        tabBarButton: HapticTab,
        tabBarStyle: {
          position: 'absolute',
          left: 16,
          right: 16,
          bottom: 14,
          height: 66,
          borderRadius: 24,
          borderTopWidth: 0,
          backgroundColor: isDark ? '#0f172a' : '#ffffff',
          shadowColor: '#101828',
          shadowOpacity: 0.15,
          shadowRadius: 20,
          shadowOffset: { width: 0, height: 8 },
          elevation: 16,
          paddingBottom: 0,
          display: isLoggedIn ? 'flex' : 'none',
        },
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: '700',
          marginBottom: 6,
          letterSpacing: 0.3,
        },
        tabBarIconStyle: {
          marginTop: 6,
        },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Eventos',
          tabBarIcon: ({ color }) => <Ionicons size={24} name="calendar-outline" color={color} />,
        }}
      />
      <Tabs.Screen
        name="calendario"
        options={{
          href: isLoggedIn ? undefined : null,
          title: 'Agenda',
          tabBarIcon: ({ color }) => <Ionicons size={24} name="today-outline" color={color} />,
        }}
      />
      <Tabs.Screen
        name="mapa"
        options={{
          href: isLoggedIn ? undefined : null,
          title: 'Mapa',
          tabBarIcon: ({ color }) => <Ionicons size={24} name="map-outline" color={color} />,
        }}
      />
      <Tabs.Screen
        name="assistente"
        options={{
          href: isLoggedIn && !isAdminAccount ? undefined : null,
          title: 'Assistente',
          tabBarIcon: ({ color }) => <Ionicons size={24} name="chatbubble-ellipses-outline" color={color} />,
        }}
      />
      <Tabs.Screen
        name="gerenciar-eventos"
        options={{
          href: isLoggedIn && isAdminAccount ? undefined : null,
          title: 'Gestão',
          tabBarIcon: ({ color }) => <Ionicons size={24} name="construct-outline" color={color} />,
        }}
      />
      <Tabs.Screen
        name="notificacoes"
        options={{
          href: isLoggedIn && !isStaffAccount && !isAdminAccount ? undefined : null,
          title: 'Avisos',
          tabBarIcon: ({ color }) => <Ionicons size={24} name="notifications-outline" color={color} />,
        }}
      />
      <Tabs.Screen
        name="perfil"
        options={{
          href: isLoggedIn ? undefined : null,
          title: 'Perfil',
          tabBarIcon: ({ color }) => <Ionicons size={24} name="person-outline" color={color} />,
        }}
      />
      <Tabs.Screen name="explore" options={{ href: null }} />
    </Tabs>
  );
}
