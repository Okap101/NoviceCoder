// Choublak design tokens — Haitian hibiscus-inspired palette.
export const colors = {
  primary: "#D93846", // Hibiscus Red
  primaryDark: "#B72432",
  pink: "#F4A3B4", // Soft Hibiscus Pink
  pinkSoft: "#FAD9E0",
  green: "#1B4D3E", // Deep Tropical Green
  greenSoft: "#2E6A56",
  cream: "#F4F0E6",
  bg: "#FDFBF7", // Warm White
  textPrimary: "#1A1A1A",
  textSecondary: "#4A4A4A",
  textMuted: "#8A8A8A",
  white: "#FFFFFF",
  border: "#EAE4D5",
  shadow: "rgba(27, 77, 62, 0.08)",
  overlay: "rgba(26, 26, 26, 0.55)",
  danger: "#C93030",
  success: "#2E7D5B",
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const radius = {
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  pill: 9999,
};

export const typography = {
  h1: { fontSize: 34, fontWeight: "800" as const, letterSpacing: -0.5, lineHeight: 40 },
  h2: { fontSize: 26, fontWeight: "700" as const, letterSpacing: -0.3, lineHeight: 32 },
  h3: { fontSize: 20, fontWeight: "700" as const, lineHeight: 26 },
  bodyLarge: { fontSize: 17, fontWeight: "500" as const, lineHeight: 24 },
  body: { fontSize: 15, fontWeight: "400" as const, lineHeight: 22 },
  small: { fontSize: 13, fontWeight: "400" as const, lineHeight: 18 },
  overline: {
    fontSize: 11,
    fontWeight: "700" as const,
    letterSpacing: 1.2,
    lineHeight: 14,
    textTransform: "uppercase" as const,
  },
};

export const shadows = {
  soft: {
    shadowColor: "#1B4D3E",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
  medium: {
    shadowColor: "#1B4D3E",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 6,
  },
};

export const INTERESTS = [
  "Konpa",
  "Kompa",
  "Rara",
  "Rabòday",
  "Zouk",
  "Gospel",
  "Afrobeats",
  "Hip-Hop",
  "Books",
  "Food",
  "Travel",
  "Carnival",
  "Soccer",
  "Professional networking",
  "Volunteering",
];

export const GENERATIONS = [
  { key: "born-in-haiti", label: "Born in Haiti" },
  { key: "came-as-child", label: "Came as a child" },
  { key: "first-gen", label: "First-generation" },
  { key: "second-gen", label: "Second-generation" },
];

export const LANGUAGES = ["Kreyòl", "French", "English", "Spanish"];

export const RELATIONSHIP_GOALS = [
  { key: "marriage", label: "Marriage" },
  { key: "long-term", label: "Long-term" },
  { key: "dating", label: "Dating" },
  { key: "friendship", label: "Friendship" },
];

export const KREYOL_FLUENCY = [
  { key: "fluent", label: "Fluent" },
  { key: "conversational", label: "Conversational" },
  { key: "basic", label: "Basic" },
  { key: "learning", label: "Learning" },
];

export const EVENT_CATEGORIES = [
  { key: "all", label: "All" },
  { key: "konpa-night", label: "Konpa Nights" },
  { key: "cookout", label: "Cookouts" },
  { key: "professional", label: "Professional" },
  { key: "church", label: "Church" },
  { key: "charity", label: "Charity" },
  { key: "festival", label: "Festivals" },
];
