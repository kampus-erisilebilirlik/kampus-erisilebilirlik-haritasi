import Ionicons from "@expo/vector-icons/Ionicons";
import type { ComponentProps } from "react";
import type { PressableProps } from "react-native";

import { useTheme } from "@/theme/ThemeProvider";
import { minTouchSize } from "@/theme/tokens";
import { AppPressable } from "./AppPressable";
import { AppText } from "./AppText";

type IconName = ComponentProps<typeof Ionicons>["name"];

type Props = Omit<PressableProps, "children"> & {
  label: string;
  variant?: "primary" | "secondary" | "tonal" | "ghost";
  size?: "md" | "sm";
  icon?: IconName;
};

export function AppButton({ label, variant = "primary", size = "md", icon, disabled, style, ...rest }: Props) {
  const { colors, spacing, radius, shadows, highContrast } = useTheme();
  const fg =
    variant === "primary"
      ? colors.onPrimary
      : variant === "tonal" || variant === "ghost"
        ? colors.primary
        : colors.text;

  const bg =
    variant === "primary"
      ? colors.primary
      : variant === "tonal"
        ? colors.primarySoft
        : variant === "ghost"
          ? "transparent"
          : colors.background;

  const borderWidth =
    variant === "primary"
      ? 0
      : variant === "secondary"
        ? highContrast
          ? 1.5
          : 1
        : highContrast
          ? 1.5
          : 0;

  const borderColor =
    variant === "secondary"
      ? highContrast
        ? colors.border
        : colors.divider
      : highContrast
        ? colors.border
        : "transparent";

  const compact = size === "sm";

  return (
    <AppPressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      style={(state) => [
        {
          minHeight: minTouchSize,
          minWidth: minTouchSize,
          flexDirection: "row",
          gap: compact ? spacing.xs : spacing.xs + 2,
          paddingHorizontal: compact ? spacing.sm + 4 : spacing.md,
          paddingVertical: compact ? spacing.xs + 2 : spacing.sm + 2,
          borderRadius: radius.md,
          borderWidth,
          borderColor,
          backgroundColor: bg,
          alignItems: "center",
          justifyContent: "center",
          ...(variant === "primary" && !disabled ? shadows.sm : {}),
          opacity: disabled ? 0.5 : state.pressed ? 0.82 : 1,
          transform: [{ scale: state.pressed && !disabled ? 0.985 : 1 }],
        },
        typeof style === "function" ? style(state) : style,
      ]}
      {...rest}
    >
      {icon && <Ionicons name={icon} size={compact ? 18 : 20} color={fg} importantForAccessibility="no" />}
      <AppText variant="label" style={{ color: fg, textAlign: "center", flexShrink: 1 }}>
        {label}
      </AppText>
    </AppPressable>
  );
}
