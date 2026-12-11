import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { api } from '../lib/api';
import { useT } from '../lib/i18n';
import { useStore } from '../lib/store';
import { colors, radius, shadow, spacing } from '../theme';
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
import CategoryFormScreen from '../screens/CategoryFormScreen';
import ItemTypeFormScreen from '../screens/ItemTypeFormScreen';
import ExpensesScreen from '../screens/ExpensesScreen';
import ExpenseFormScreen from '../screens/ExpenseFormScreen';
import ExpenseTypeFormScreen from '../screens/ExpenseTypeFormScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tabs = createBottomTabNavigator<TabParamList>();

function TabIcon({ name, focused }: { name: string; focused: boolean }) {
  return (
    <Ionicons
      name={name}
      size={24}
      color={focused ? colors.white : colors.muted}
    />
  );
}

function MainTabs() {
  const t = useT();
  return (
    <Tabs.Navigator
      screenOptions={{
        tabBarActiveTintColor: colors.white,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: {
          backgroundColor: colors.card,
          borderTopWidth: 0,
          height: 72,
          paddingTop: 8,
          paddingBottom: 12,
          paddingHorizontal: spacing.sm,
          ...shadow.tabBar,
        },
        tabBarLabelStyle: { fontSize: 10, fontWeight: '700', marginTop: 2 },
        tabBarShowLabel: true,
        tabBarHideOnKeyboard: true,
      }}
    >
      <Tabs.Screen
        name="Dashboard"
        component={DashboardScreen}
        options={{
          title: t('dashboard'),
          tabBarIcon: ({ focused }) => (
            <TabIcon name={focused ? 'grid' : 'grid-outline'} focused={focused} />
          ),
          tabBarActiveBackgroundColor: colors.primary,
          tabBarItemStyle: { borderRadius: radius.md, marginHorizontal: 2 },
        }}
      />
      <Tabs.Screen
        name="Bookings"
        component={BookingsScreen}
        options={{
          title: t('bookings'),
          tabBarIcon: ({ focused }) => (
            <TabIcon name={focused ? 'calendar' : 'calendar-outline'} focused={focused} />
          ),
          tabBarActiveBackgroundColor: colors.primary,
          tabBarItemStyle: { borderRadius: radius.md, marginHorizontal: 2 },
        }}
      />
      <Tabs.Screen
        name="Clients"
        component={ClientsScreen}
        options={{
          title: t('clients'),
          tabBarIcon: ({ focused }) => (
            <TabIcon name={focused ? 'people' : 'people-outline'} focused={focused} />
          ),
          tabBarActiveBackgroundColor: colors.primary,
          tabBarItemStyle: { borderRadius: radius.md, marginHorizontal: 2 },
        }}
      />
      <Tabs.Screen
        name="Inventory"
        component={InventoryScreen}
        options={{
          title: t('inventory'),
          tabBarIcon: ({ focused }) => (
            <TabIcon name={focused ? 'cube' : 'cube-outline'} focused={focused} />
          ),
          tabBarActiveBackgroundColor: colors.primary,
          tabBarItemStyle: { borderRadius: radius.md, marginHorizontal: 2 },
        }}
      />
      <Tabs.Screen
        name="Expenses"
        component={ExpensesScreen}
        options={{
          title: t('expenses'),
          tabBarIcon: ({ focused }) => (
            <TabIcon name={focused ? 'receipt' : 'receipt-outline'} focused={focused} />
          ),
          tabBarActiveBackgroundColor: colors.primary,
          tabBarItemStyle: { borderRadius: radius.md, marginHorizontal: 2 },
        }}
      />
      <Tabs.Screen
        name="Settings"
        component={SettingsScreen}
        options={{
          title: t('settings'),
          tabBarIcon: ({ focused }) => (
            <TabIcon name={focused ? 'settings' : 'settings-outline'} focused={focused} />
          ),
          tabBarActiveBackgroundColor: colors.primary,
          tabBarItemStyle: { borderRadius: radius.md, marginHorizontal: 2 },
        }}
      />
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
      .then(user => {
        useStore.getState().setUser(user);
        if (user.whatsapp_country_code) {
          useStore.getState().setWhatsappCountryCode(user.whatsapp_country_code);
        }
      })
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
          headerTintColor: colors.primary,
          headerTitleStyle: { fontWeight: '700', fontSize: 17 },
          headerShadowVisible: true,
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
            <Stack.Screen
              name="CategoryForm"
              component={CategoryFormScreen}
              options={{ title: t('categories') }}
            />
            <Stack.Screen
              name="ItemTypeForm"
              component={ItemTypeFormScreen}
              options={{ title: t('itemTypes') }}
            />
            <Stack.Screen
              name="ExpenseForm"
              component={ExpenseFormScreen}
              options={{ title: t('expenses') }}
            />
            <Stack.Screen
              name="ExpenseTypeForm"
              component={ExpenseTypeFormScreen}
              options={{ title: t('expenseTypes') }}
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
