import { useCallback, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { colors, radius, spacing, typography } from "@/src/theme";
import { api } from "@/src/api";

type MatchItem = {
  match_id: string;
  other: { user_id: string; name: string; photos?: string[]; city?: string; verified?: boolean };
  last_message?: string | null;
  last_message_at?: string | null;
  created_at?: string;
};

export default function Matches() {
  const router = useRouter();
  const [matches, setMatches] = useState<MatchItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await api.matches();
      setMatches(r.matches);
    } catch (e) {
      console.warn(e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const newBlooms = matches.filter((m) => !m.last_message);
  const conversations = matches.filter((m) => !!m.last_message);

  if (loading) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <Text style={styles.title} testID="matches-title">
          Your Bouquet
        </Text>
        <Text style={styles.subtitle}>
          {matches.length} {matches.length === 1 ? "match" : "matches"} — say bonjou 💐
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={colors.primary} />}
        showsVerticalScrollIndicator={false}
      >
        {matches.length === 0 ? (
          <EmptyState />
        ) : (
          <>
            {newBlooms.length > 0 ? (
              <View style={styles.section}>
                <Text style={styles.sectionLabel}>New Blooms</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.newBloomsRow}
                >
                  {newBlooms.map((m) => (
                    <TouchableOpacity
                      key={m.match_id}
                      testID={`new-bloom-${m.other.user_id}`}
                      style={styles.bloomItem}
                      onPress={() => router.push(`/chat/${m.match_id}`)}
                      activeOpacity={0.85}
                    >
                      <View style={styles.bloomRing}>
                        <Image
                          source={{ uri: m.other.photos?.[0] || "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=200" }}
                          style={styles.bloomAvatar}
                        />
                      </View>
                      <Text style={styles.bloomName} numberOfLines={1}>
                        {m.other.name.split(" ")[0]}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            ) : null}

            <View style={styles.section}>
              <Text style={styles.sectionLabel}>Messages</Text>
              {conversations.length === 0 ? (
                <Text style={styles.hint}>No conversations yet. Tap a new bloom above to start one.</Text>
              ) : (
                conversations.map((m) => (
                  <TouchableOpacity
                    key={m.match_id}
                    testID={`conversation-${m.match_id}`}
                    style={styles.convItem}
                    onPress={() => router.push(`/chat/${m.match_id}`)}
                    activeOpacity={0.85}
                  >
                    <Image
                      source={{ uri: m.other.photos?.[0] || "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=200" }}
                      style={styles.convAvatar}
                    />
                    <View style={{ flex: 1 }}>
                      <View style={styles.convNameRow}>
                        <Text style={styles.convName} numberOfLines={1}>
                          {m.other.name}
                        </Text>
                        {m.other.verified ? (
                          <Ionicons name="checkmark-circle" size={14} color={colors.green} />
                        ) : null}
                      </View>
                      <Text style={styles.convLast} numberOfLines={1}>
                        {m.last_message}
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
                  </TouchableOpacity>
                ))
              )}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function EmptyState() {
  return (
    <View style={styles.empty} testID="matches-empty">
      <View style={styles.emptyFlower}>
        <Ionicons name="heart" size={48} color={colors.primary} />
      </View>
      <Text style={styles.emptyTitle}>No blooms yet.</Text>
      <Text style={styles.emptySub}>
        Head to the Bloom tab and start swiping. When someone likes you back, they&apos;ll show up here.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.md },
  title: { ...typography.h2, color: colors.green },
  subtitle: { ...typography.small, color: colors.textSecondary, marginTop: 4 },
  scroll: { paddingBottom: spacing.xl },
  section: { marginTop: spacing.md },
  sectionLabel: {
    ...typography.overline,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  newBloomsRow: { gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.xs },
  bloomItem: { alignItems: "center", width: 72 },
  bloomRing: {
    width: 72,
    height: 72,
    borderRadius: 36,
    padding: 3,
    borderWidth: 2,
    borderColor: colors.pink,
    alignItems: "center",
    justifyContent: "center",
  },
  bloomAvatar: { width: 64, height: 64, borderRadius: 32 },
  bloomName: { ...typography.small, color: colors.textPrimary, marginTop: 6, fontWeight: "600" },
  convItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.white,
    marginHorizontal: spacing.md,
    borderRadius: radius.md,
    marginBottom: spacing.sm,
  },
  convAvatar: { width: 56, height: 56, borderRadius: 28 },
  convNameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  convName: { fontSize: 16, fontWeight: "700", color: colors.textPrimary },
  convLast: { ...typography.small, color: colors.textSecondary, marginTop: 2 },
  hint: { ...typography.small, color: colors.textMuted, paddingHorizontal: spacing.lg },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  empty: {
    padding: spacing.xl,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.md,
    marginTop: spacing.xxl,
  },
  emptyFlower: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: colors.pinkSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyTitle: { ...typography.h3, color: colors.green },
  emptySub: { ...typography.body, color: colors.textSecondary, textAlign: "center" },
});
