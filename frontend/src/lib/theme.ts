export const theme = {
  bg: {
    base: "#0A0B0E",
    surface: "#121316",
    elevated: "#1C1E23",
    modalOverlay: "rgba(0,0,0,0.7)",
  },
  border: {
    default: "rgba(255,255,255,0.10)",
    strong: "rgba(255,255,255,0.18)",
    focus: "rgba(59,130,246,0.5)",
  },
  text: {
    primary: "#F8FAFC",
    secondary: "#94A3B8",
    tertiary: "#64748B",
    inverted: "#0A0B0E",
  },
  accent: {
    primary: "#2563EB",
    primaryHover: "#3B82F6",
    success: "#10B981",
    warning: "#F59E0B",
    danger: "#EF4444",
  },
  radius: { card: 12, button: 10, badge: 999 },
  space: (n: number) => n * 4,
  font: {
    heading: undefined as string | undefined, // system fallback
    body: undefined as string | undefined,
    mono: "Menlo",
  },
};

export type Theme = typeof theme;
