import Ionicons from "@expo/vector-icons/Ionicons";
import { Tabs } from "expo-router";
import type { ComponentProps } from "react";
import { View } from "react-native";

import { useTheme } from "@/theme/ThemeProvider";

type IconName = ComponentProps<typeof Ionicons>["name"];

const tabs: {
  name: string;
  title: string;
  icon: IconName;
  activeIcon: IconName;
  a11y: string;
  headerShown?: boolean;
}[] = [
  { name: "index", title: "Harita", icon: "map-outline", activeIcon: "map", a11y: "Harita sekmesi", headerShown: false },
  {
    name: "liste",
    title: "Liste",
    icon: "list-outline",
    activeIcon: "list",
    a11y: "Liste sekmesi, tüm noktalar",
  },
  {
    name: "bilgi",
    title: "Bilgi",
    icon: "information-circle-outline",
    activeIcon: "information-circle",
    a11y: "Bilgi ve ayarlar sekmesi",
  },
];

export default function TabsLayout() {
  const { colors, radius, highContrast } = useTheme();
  return (
    <Tabs
      screenOptions={{
        headerStyle: {
          backgroundColor: colors.background,
          borderBottomWidth: 1,
          borderBottomColor: highContrast ? colors.border : colors.divider,
        },
        headerShadowVisible: false,
        headerTitleStyle: { fontWeight: "700", fontSize: 19 },
        headerTintColor: colors.text,
        tabBarStyle: {
          backgroundColor: colors.background,
          borderTopWidth: 1,
          borderTopColor: highContrast ? colors.border : colors.divider,
          paddingTop: 6,
          height: 62,
        },
        tabBarLabelStyle: { fontSize: 12, fontWeight: "600", marginBottom: 4 },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        sceneStyle: { backgroundColor: colors.surface },
      }}
    >
      {tabs.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            headerShown: tab.headerShown ?? true,
            tabBarAccessibilityLabel: tab.a11y,
            tabBarIcon: ({ focused }) => (
              <View
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 3,
                  borderRadius: radius.pill,
                  backgroundColor: focused ? colors.primarySoft : "transparent",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Ionicons
                  name={focused ? tab.activeIcon : tab.icon}
                  color={focused ? colors.primary : colors.textMuted}
                  size={22}
                />
              </View>
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
