import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { api } from '../lib/api';
import { useT } from '../lib/i18n';
import { useStore } from '../lib/store';
import { colors } from '../theme';
import type { User } from '../types';
import type { RootStackParamList, TabParamList } from './types';
import LoginScreen from '../screens/LoginScreen';
import SettingsScreen from '../screens/SettingsScreen';
import DashboardScreen from '../screens/DashboardScreen';
import BookingsScreen from '../screens/BookingsScreen';
import BookingDetailScreen from '../screens/BookingDetailScreen';
import BookingCreateScreen from '../screens/BookingCreateScreen';
import BookingEditScreen from '../screens/BookingEditScreen';
import ClientsScreen from '../screens/ClientsScreen';
import ClientDetailScreen from '../screens/ClientDetailScreen';
import ClientFormScreen from '../screens/ClientFormScreen';
import InventoryScreen from '../screens/InventoryScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tabs = createBottomTabNavigator<TabParamList>();

function MainTabs() {
  const t = useT();
  return (
    <Tabs.Navigator
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: {
          backgroundColor: colors.card,
          borderTopColor: colors.border,
          height: 62,
          paddingTop: 6,
          paddingBottom: 8,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
      }}
    >
      <Tabs.Screen name="Dashboard" component={DashboardScreen} options={{ title: t('dashboard') }} />
      <Tabs.Screen name="Bookings" component={BookingsScreen} options={{ title: t('bookings') }} />
      <Tabs.Screen name="Clients" component={ClientsScreen} options={{ title: t('clients') }} />
      <Tabs.Screen name="Inventory" component={InventoryScreen} options={{ title: t('inventory') }} />
      <Tabs.Screen name="Settings" component={SettingsScreen} options={{ title: t('settings') }} />
    </Tabs.Navigator>
  );
}

export default function RootNavigator() {
  const t = useT();
  const hydrated = useStore(state => state.hydrated);
  const token = useStore(state => state.token);

  useEffect(() => {
    void useStore.getState().hydrate();
  }, []);

  useEffect(() => {
    if (!hydrated || !token) {
      return;
    }
    api
      .get<User>('/auth/me')
      .then(user => useStore.getState().setUser(user))
      .catch(() => {
        // 401 is handled by the api interceptor (auto logout)
      });
  }, [hydrated, token]);

  if (!hydrated) {
    return (
      <View style={styles.splash}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <Stack.Navigator
        screenOptions={{
          headerTitleAlign: 'center',
          headerStyle: { backgroundColor: colors.card },
          headerTintColor: colors.text,
          headerTitleStyle: { fontWeight: '700' },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        {token ? (
          <>
            <Stack.Screen name="Tabs" component={MainTabs} options={{ headerShown: false }} />
            <Stack.Screen
              name="BookingDetail"
              component={BookingDetailScreen}
              options={{ title: t('bookings') }}
            />
            <Stack.Screen
              name="BookingCreate"
              component={BookingCreateScreen}
              options={{ title: t('newBooking') }}
            />
            <Stack.Screen
              name="BookingEdit"
              component={BookingEditScreen}
              options={{ title: t('editBooking') }}
            />
            <Stack.Screen
              name="ClientDetail"
              component={ClientDetailScreen}
              options={{ title: t('clients') }}
            />
            <Stack.Screen
              name="ClientForm"
              component={ClientFormScreen}
              options={{ title: t('clients') }}
            />
            <Stack.Screen name="Settings" component={SettingsScreen} options={{ title: t('settings') }} />
          </>
        ) : (
          <>
            <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
            <Stack.Screen name="Settings" component={SettingsScreen} options={{ title: t('settings') }} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bg,
  },
});
