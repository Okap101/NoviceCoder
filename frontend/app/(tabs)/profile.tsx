import { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { colors, radius, spacing, typography, shadows } from "@/src/theme";
import { useAuth } from "@/src/context/AuthContext";
import { api } from "@/src/api";

export default function Profile() {
  const router = useRouter();
  const { user, logout, refresh } = useAuth();
  const [verifying, setVerifying] = useState(false);

  if (!user) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <ActivityIndicator />
      </SafeAreaView>
    );
  }

  const verify = async () => {
    setVerifying(true);
    try {
      await api.verifySelfie();
      await refresh();
    } finally {
      setVerifying(false);
    }
  };

  const displayGen = user.generation?.replace(/-/g, " ") || "—";
  const displayGoal = user.relationship_goal?.replace(/-/g, " ") || "—";

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.title} testID="profile-title">
            Your profile
          </Text>
        </View>

        <View style={styles.hero}>
          <Image
            source={{ uri: user.photos?.[0] || "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=600" }}
            style={styles.heroImg}
          />
          <View style={styles.heroBody}>
            <View style={styles.heroNameRow}>
              <Text style={styles.heroName} testID="profile-name">
                {user.name}
                {user.age ? `, ${user.age}` : ""}
              </Text>
              {user.verified ? (
                <Ionicons name="checkmark-circle" size={20} color={colors.green} />
              ) : null}
            </View>
            {user.city ? (
              <View style={styles.heroMeta}>
                <Ionicons name="location-outline" size={14} color={colors.textSecondary} />
                <Text style={styles.heroMetaText}>
                  {user.city}
                  {user.state ? `, ${user.state}` : ""}
                </Text>
              </View>
            ) : null}
          </View>
        </View>

        {!user.verified ? (
          <TouchableOpacity
            testID="verify-cta"
            style={styles.verifyCard}
            onPress={verify}
            disabled={verifying}
            activeOpacity={0.9}
          >
            <View style={styles.verifyIcon}>
              <Ionicons name="shield-checkmark" size={22} color={colors.white} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.verifyTitle}>Get a Trust Badge</Text>
              <Text style={styles.verifySub}>Verify your selfie to show you&apos;re real.</Text>
            </View>
            {verifying ? (
              <ActivityIndicator color={colors.green} />
            ) : (
              <Ionicons name="chevron-forward" size={20} color={colors.green} />
            )}
          </TouchableOpacity>
        ) : null}

        <Section title="Your Story">
          <Row label="Generation" value={displayGen} />
          <Row label="Looking for" value={displayGoal} />
          {user.religion ? <Row label="Faith" value={user.religion} /> : null}
          {user.kreyol_fluency ? <Row label="Kreyòl" value={user.kreyol_fluency} /> : null}
          {user.languages && user.languages.length > 0 ? (
            <Row label="Languages" value={user.languages.join(", ")} />
          ) : null}
        </Section>

        {user.bio ? (
          <Section title="About Me">
            <Text style={styles.bio} testID="profile-bio">
              {user.bio}
            </Text>
          </Section>
        ) : null}

        <Section title="Cultural Interests">
          <View style={styles.pillWrap}>
            {(user.interests || []).map((i) => (
              <View key={i} style={styles.pill}>
                <Text style={styles.pillText}>{i}</Text>
              </View>
            ))}
          </View>
        </Section>

        <TouchableOpacity
          testID="edit-profile-button"
          style={styles.editBtn}
          onPress={() => router.push("/onboarding/profile-setup")}
          activeOpacity={0.88}
        >
          <Ionicons name="pencil" size={16} color={colors.green} />
          <Text style={styles.editBtnText}>Edit profile</Text>
        </TouchableOpacity>

        <TouchableOpacity
          testID="logout-button"
          style={styles.logoutBtn}
          onPress={async () => {
            await logout();
            router.replace("/welcome");
          }}
          activeOpacity={0.85}
        >
          <Text style={styles.logoutText}>Log out</Text>
        </TouchableOpacity>

        <Text style={styles.tagline}>Choublak — Find Your Bloom 🌺</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.sectionCard}>{children}</View>
    </View>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.md },
  header: { marginBottom: spacing.xs },
  title: { ...typography.h2, color: colors.green },
  hero: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: spacing.md,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    ...shadows.soft,
  },
  heroImg: { width: 84, height: 84, borderRadius: 42 },
  heroBody: { flex: 1, gap: 4 },
  heroNameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  heroName: { fontSize: 20, fontWeight: "800", color: colors.textPrimary },
  heroMeta: { flexDirection: "row", alignItems: "center", gap: 4 },
  heroMetaText: { ...typography.small, color: colors.textSecondary },
  verifyCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.md,
    backgroundColor: colors.pinkSoft,
    borderRadius: radius.lg,
  },
  verifyIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  verifyTitle: { fontSize: 15, fontWeight: "800", color: colors.green },
  verifySub: { ...typography.small, color: colors.textSecondary, marginTop: 2 },
  section: { gap: spacing.sm },
  sectionTitle: {
    ...typography.overline,
    color: colors.textSecondary,
    marginLeft: spacing.xs,
  },
  sectionCard: { backgroundColor: colors.white, borderRadius: radius.lg, padding: spacing.md, ...shadows.soft },
  row: { flexDirection: "row", justifyContent: "space-between", paddingVertical: spacing.sm },
  rowLabel: { color: colors.textSecondary, fontSize: 14, fontWeight: "600" },
  rowValue: { color: colors.textPrimary, fontSize: 14, fontWeight: "600", textTransform: "capitalize", flex: 1, textAlign: "right", marginLeft: spacing.md },
  bio: { ...typography.body, color: colors.textPrimary },
  pillWrap: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  pill: {
    backgroundColor: colors.cream,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
  },
  pillText: { color: colors.green, fontWeight: "700", fontSize: 13 },
  editBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: colors.cream,
    borderRadius: radius.pill,
    paddingVertical: 14,
  },
  editBtnText: { color: colors.green, fontWeight: "700" },
  logoutBtn: { alignItems: "center", paddingVertical: spacing.md },
  logoutText: { color: colors.textSecondary, fontWeight: "700" },
  tagline: { textAlign: "center", color: colors.pink, fontWeight: "700", fontSize: 12, marginTop: spacing.md },
});
