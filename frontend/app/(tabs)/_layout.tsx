import { Tabs } from "expo-router";
import { LayoutDashboard, Clock, NotebookPen, Settings } from "lucide-react-native";
import { Platform, StyleSheet, View } from "react-native";

import { theme } from "@/src/lib/theme";

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarShowLabel: true,
        tabBarActiveTintColor: theme.text.primary,
        tabBarInactiveTintColor: theme.text.tertiary,
        tabBarStyle: styles.tabBar,
        tabBarLabelStyle: styles.label,
        tabBarItemStyle: { paddingTop: 6 },
        sceneStyle: { backgroundColor: theme.bg.base },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Vault",
          tabBarIcon: ({ color }) => (
            <View testID="tab-icon-vault">
              <LayoutDashboard size={20} color={color} strokeWidth={2} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: "History",
          tabBarIcon: ({ color }) => (
            <View testID="tab-icon-history">
              <Clock size={20} color={color} strokeWidth={2} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="notes"
        options={{
          title: "Notes",
          tabBarIcon: ({ color }) => (
            <View testID="tab-icon-notes">
              <NotebookPen size={20} color={color} strokeWidth={2} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: "Settings",
          tabBarIcon: ({ color }) => (
            <View testID="tab-icon-settings">
              <Settings size={20} color={color} strokeWidth={2} />
            </View>
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: "rgba(10,11,14,0.95)",
    borderTopColor: theme.border.default,
    borderTopWidth: StyleSheet.hairlineWidth,
    height: Platform.OS === "ios" ? 86 : 68,
    paddingBottom: Platform.OS === "ios" ? 24 : 10,
  },
  label: {
    fontSize: 11,
    letterSpacing: 0.5,
    fontWeight: "600",
    textTransform: "uppercase",
  },
});
