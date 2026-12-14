import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import { TextInput, View } from "react-native";

import { useTheme } from "@/theme/ThemeProvider";
import { minTouchSize } from "@/theme/tokens";
import { AppPressable } from "./AppPressable";

type Props = {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  accessibilityLabel?: string;
  onFocusChange?: (focused: boolean) => void;
  elevated?: boolean;
};

// Tek dokunuşla temizlenebilen erişilebilir arama kapsülü; elevated ile harita üstünde yüzer
export function SearchBar({
  value,
  onChangeText,
  placeholder = "Bina veya olanak ara…",
  accessibilityLabel = "Bina veya nokta ara",
  onFocusChange,
  elevated = false,
}: Props) {
  const { colors, spacing, radius, shadows, highContrast } = useTheme();
  const [focused, setFocused] = useState(false);

  return (
    <View
      style={{
        minHeight: minTouchSize,
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.sm,
        paddingLeft: spacing.md,
        paddingRight: value.length > 0 ? 4 : spacing.md,
        borderRadius: radius.pill,
        borderWidth: focused ? 2 : highContrast ? 1.5 : 1,
        borderColor: focused ? colors.focus : highContrast ? colors.border : colors.divider,
        backgroundColor: elevated ? colors.background : colors.surface,
        ...(elevated ? shadows.md : {}),
      }}
    >
      <Ionicons name="search" size={19} color={focused ? colors.primary : colors.textMuted} importantForAccessibility="no" />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        accessibilityLabel={accessibilityLabel}
        returnKeyType="search"
        autoCorrect={false}
        onFocus={() => {
          setFocused(true);
          onFocusChange?.(true);
        }}
        onBlur={() => {
          setFocused(false);
          onFocusChange?.(false);
        }}
        style={{
          flex: 1,
          minHeight: minTouchSize - 4,
          paddingVertical: spacing.xs,
          color: colors.text,
          fontSize: 15,
        }}
      />
      {value.length > 0 && (
        <AppPressable
          onPress={() => onChangeText("")}
          accessibilityRole="button"
          accessibilityLabel="Aramayı temizle"
          style={({ pressed }) => ({
            width: minTouchSize - 4,
            height: minTouchSize - 4,
            borderRadius: radius.pill,
            alignItems: "center",
            justifyContent: "center",
            opacity: pressed ? 0.7 : 1,
          })}
        >
          <Ionicons name="close-circle" size={20} color={colors.textMuted} importantForAccessibility="no" />
        </AppPressable>
      )}
    </View>
  );
}
