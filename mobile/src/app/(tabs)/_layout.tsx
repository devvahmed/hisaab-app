import React from 'react';
import { Text, StyleSheet, Platform, View, ActivityIndicator } from 'react-native';
import { Tabs, Redirect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '@/constants/theme';
import { useLanguage } from '@/context/LanguageContext';
import { useAuth } from '@/context/AuthContext';

export default function TabLayout() {
  const { t } = useLanguage();
  const { session, isLoading } = useAuth();
  const insets = useSafeAreaInsets();

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  if (!session) {
    return <Redirect href="/(auth)/login" />;
  }

  // Ensure safe padding for Android gesture navigation bar & iOS home indicator
  const bottomInset = Math.max(insets.bottom, Platform.OS === 'android' ? 14 : 12);
  const tabHeight = 60 + bottomInset;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: Colors.primary,
        tabBarInactiveTintColor: Colors.textSecondary,
        tabBarStyle: {
          backgroundColor: Colors.white,
          borderTopColor: Colors.border,
          borderTopWidth: 1,
          height: tabHeight,
          paddingTop: 8,
          paddingBottom: bottomInset,
          elevation: 10,
          shadowColor: '#000000',
          shadowOffset: { width: 0, height: -3 },
          shadowOpacity: 0.06,
          shadowRadius: 10,
        },
        tabBarItemStyle: styles.tabBarItem,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t.tabHome,
          tabBarIcon: ({ color, focused }: any) => (
            <Ionicons
              name={focused ? 'home' : 'home-outline'}
              size={24}
              color={color ?? Colors.primary}
            />
          ),
          tabBarLabel: ({ color }: any) => (
            <Text
              numberOfLines={1}
              style={[styles.tabLabel, { color: color ?? Colors.primary }]}
            >
              {t.tabHome}
            </Text>
          ),
        }}
      />
      <Tabs.Screen
        name="customers"
        options={{
          title: t.tabCustomers,
          tabBarIcon: ({ color, focused }: any) => (
            <Ionicons
              name={focused ? 'people' : 'people-outline'}
              size={24}
              color={color ?? Colors.primary}
            />
          ),
          tabBarLabel: ({ color }: any) => (
            <Text
              numberOfLines={1}
              style={[styles.tabLabel, { color: color ?? Colors.primary }]}
            >
              {t.tabCustomers}
            </Text>
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: t.tabSettings,
          tabBarIcon: ({ color, focused }: any) => (
            <Ionicons
              name={focused ? 'settings' : 'settings-outline'}
              size={24}
              color={color ?? Colors.primary}
            />
          ),
          tabBarLabel: ({ color }: any) => (
            <Text
              numberOfLines={1}
              style={[styles.tabLabel, { color: color ?? Colors.primary }]}
            >
              {t.tabSettings}
            </Text>
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: Colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBarItem: {
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 2,
  },
  tabLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 3,
    textAlign: 'center',
  },
});
