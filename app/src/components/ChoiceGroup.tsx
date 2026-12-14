import Ionicons from "@expo/vector-icons/Ionicons";
import { View } from "react-native";

import { useTheme } from "@/theme/ThemeProvider";
import { minTouchSize } from "@/theme/tokens";
import { AppPressable } from "./AppPressable";
import { AppText } from "./AppText";

type Option<T extends string> = { value: T; label: string };

type Props<T extends string> = {
  label: string;
  options: readonly Option<T>[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
};

// Tek seçimli kapsül grubu (radiogroup); %200 yazıda alt satıra kayar
export function ChoiceGroup<T extends string>({ label, options, value, onChange, disabled }: Props<T>) {
  const { colors, spacing, radius } = useTheme();
  return (
    <View style={{ gap: spacing.xs }}>
      <AppText variant="label" style={{ color: colors.textMuted }}>
        {label}
      </AppText>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={label}
        style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs + 2 }}
      >
        {options.map((opt) => {
          const checked = opt.value === value;
          return (
            <AppPressable
              key={opt.value}
              disabled={disabled}
              onPress={() => onChange(opt.value)}
              accessibilityRole="radio"
              accessibilityState={{ checked, disabled: !!disabled }}
              accessibilityLabel={opt.label}
              style={({ pressed }) => ({
                minHeight: minTouchSize - 4,
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
                paddingHorizontal: 12,
                borderRadius: radius.pill,
                borderWidth: 1.5,
                borderColor: checked ? colors.primary : colors.border,
                backgroundColor: checked ? colors.primary : colors.surface,
                opacity: disabled ? 0.55 : pressed ? 0.8 : 1,
              })}
            >
              {checked && <Ionicons name="checkmark" size={16} color={colors.onPrimary} importantForAccessibility="no" />}
              <AppText variant="label" style={{ color: checked ? colors.onPrimary : colors.text }}>
                {opt.label}
              </AppText>
            </AppPressable>
          );
        })}
      </View>
    </View>
  );
}
