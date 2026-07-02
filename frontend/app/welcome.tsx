import { View, Text, StyleSheet, TouchableOpacity, ImageBackground, Platform } from "react-native";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";

import { colors, radius, spacing, typography, shadows } from "@/src/theme";

export default function Welcome() {
  const router = useRouter();

  return (
    <View style={styles.container} testID="welcome-screen">
      <ImageBackground
        source={{
          uri: "https://images.unsplash.com/photo-1567990989224-6441e1483ac8?w=1400",
        }}
        style={styles.hero}
        resizeMode="cover"
      >
        <LinearGradient
          colors={["rgba(217, 56, 70, 0.15)", "rgba(217, 56, 70, 0.35)", "rgba(26, 26, 26, 0.85)"]}
          style={StyleSheet.absoluteFill}
          locations={[0, 0.5, 1]}
        />
        <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
          <View style={styles.topRow}>
            <Text style={styles.wordmark} testID="brand-wordmark">
              Choublak
            </Text>
          </View>
          <View style={styles.bottom}>
            <Text style={styles.tagline} testID="welcome-title">
              Find Your Bloom.
            </Text>
            <Text style={styles.subtitle} testID="welcome-subtitle">
              A dating home for the Haitian-American community. Culture first. Conversations that
              feel like family.
            </Text>
            <TouchableOpacity
              testID="get-started-button"
              style={styles.primaryBtn}
              activeOpacity={0.88}
              onPress={() => router.push("/(auth)/signup")}
            >
              <Text style={styles.primaryBtnText}>Get Started</Text>
            </TouchableOpacity>
            <TouchableOpacity
              testID="have-account-button"
              style={styles.ghostBtn}
              activeOpacity={0.7}
              onPress={() => router.push("/(auth)/login")}
            >
              <Text style={styles.ghostBtnText}>I already have an account</Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </ImageBackground>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.primaryDark },
  hero: { flex: 1 },
  safe: { flex: 1, justifyContent: "space-between", padding: spacing.lg },
  topRow: { alignItems: "flex-start", paddingTop: spacing.md },
  wordmark: {
    color: colors.white,
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: 0.5,
    ...Platform.select({ ios: {}, android: { includeFontPadding: false } }),
  },
  bottom: { gap: spacing.md },
  tagline: {
    color: colors.white,
    fontSize: 44,
    fontWeight: "800",
    letterSpacing: -1,
    lineHeight: 48,
  },
  subtitle: {
    color: "rgba(255,255,255,0.88)",
    ...typography.bodyLarge,
    marginBottom: spacing.md,
  },
  primaryBtn: {
    backgroundColor: colors.white,
    borderRadius: radius.pill,
    paddingVertical: 18,
    alignItems: "center",
    ...shadows.medium,
  },
  primaryBtnText: {
    color: colors.primary,
    fontWeight: "800",
    fontSize: 17,
    letterSpacing: 0.3,
  },
  ghostBtn: { paddingVertical: spacing.md, alignItems: "center" },
  ghostBtnText: { color: colors.white, fontSize: 15, fontWeight: "600" },
});
