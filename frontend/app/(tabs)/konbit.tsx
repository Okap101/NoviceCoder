import { useCallback, useEffect, useState } from "react";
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
import { LinearGradient } from "expo-linear-gradient";

import { colors, radius, spacing, typography, shadows, EVENT_CATEGORIES } from "@/src/theme";
import { api } from "@/src/api";

type Event = {
  event_id: string;
  title: string;
  description: string;
  category: string;
  date_iso: string;
  city: string;
  state: string;
  image_url?: string;
  rsvp_count: number;
  is_rsvped: boolean;
};

const CATEGORY_LABELS: Record<string, string> = Object.fromEntries(
  EVENT_CATEGORIES.map((c) => [c.key, c.label]),
);

function fmtDate(iso: string) {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
  } catch {
    return iso;
  }
}

export default function Konbit() {
  const router = useRouter();
  const [events, setEvents] = useState<Event[]>([]);
  const [category, setCategory] = useState("all");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(
    async (cat = category) => {
      try {
        const r = await api.listEvents(undefined, cat === "all" ? undefined : cat);
        setEvents(r.events);
      } catch (e) {
        console.warn(e);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [category],
  );

  useEffect(() => {
    setLoading(true);
    load();
  }, [category, load]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const toggleRsvp = async (id: string) => {
    const prev = events;
    setEvents((es) =>
      es.map((e) =>
        e.event_id === id
          ? { ...e, is_rsvped: !e.is_rsvped, rsvp_count: e.rsvp_count + (e.is_rsvped ? -1 : 1) }
          : e,
      ),
    );
    try {
      await api.rsvpEvent(id);
    } catch (e) {
      setEvents(prev);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <Text style={styles.title} testID="konbit-title">
          Konbit Boards
        </Text>
        <Text style={styles.subtitle}>Real-world gatherings for the diaspora. Show up, be seen.</Text>
      </View>

      <View style={styles.chipsWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsRow}
        >
          {EVENT_CATEGORIES.map((c) => {
            const sel = category === c.key;
            return (
              <TouchableOpacity
                key={c.key}
                testID={`category-chip-${c.key}`}
                onPress={() => setCategory(c.key)}
                style={[styles.chip, sel && styles.chipSelected]}
                activeOpacity={0.85}
              >
                <Text style={[styles.chipText, sel && styles.chipTextSelected]}>{c.label}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scroll}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={colors.primary} />}
          showsVerticalScrollIndicator={false}
        >
          {events.length === 0 ? (
            <View style={styles.empty}>
              <View style={styles.emptyFlower}>
                <Ionicons name="calendar" size={48} color={colors.primary} />
              </View>
              <Text style={styles.emptyTitle}>No events in this category yet.</Text>
              <Text style={styles.emptySub}>Try another category or check back soon.</Text>
            </View>
          ) : (
            events.map((e) => (
              <TouchableOpacity
                key={e.event_id}
                testID={`event-card-${e.event_id}`}
                style={styles.card}
                onPress={() => router.push(`/event/${e.event_id}`)}
                activeOpacity={0.88}
              >
                <Image
                  source={{ uri: e.image_url || "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=800" }}
                  style={styles.cardImg}
                />
                <LinearGradient
                  colors={["transparent", "rgba(26,26,26,0.7)"]}
                  style={styles.cardImgOverlay}
                />
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{CATEGORY_LABELS[e.category] || e.category}</Text>
                </View>
                <View style={styles.cardBody}>
                  <Text style={styles.cardTitle} numberOfLines={2}>
                    {e.title}
                  </Text>
                  <View style={styles.metaRow}>
                    <Ionicons name="calendar-outline" size={14} color={colors.green} />
                    <Text style={styles.meta}>{fmtDate(e.date_iso)}</Text>
                    <Ionicons name="location-outline" size={14} color={colors.green} style={{ marginLeft: 8 }} />
                    <Text style={styles.meta}>
                      {e.city}, {e.state}
                    </Text>
                  </View>
                  <View style={styles.footerRow}>
                    <Text style={styles.rsvpCount}>{e.rsvp_count} going</Text>
                    <TouchableOpacity
                      testID={`rsvp-button-${e.event_id}`}
                      onPress={() => toggleRsvp(e.event_id)}
                      style={[styles.rsvpBtn, e.is_rsvped && styles.rsvpBtnActive]}
                      activeOpacity={0.85}
                    >
                      <Ionicons
                        name={e.is_rsvped ? "checkmark" : "add"}
                        size={16}
                        color={e.is_rsvped ? colors.white : colors.green}
                      />
                      <Text style={[styles.rsvpBtnText, e.is_rsvped && styles.rsvpBtnTextActive]}>
                        {e.is_rsvped ? "Going" : "RSVP"}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </TouchableOpacity>
            ))
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.sm },
  title: { ...typography.h2, color: colors.green },
  subtitle: { ...typography.small, color: colors.textSecondary, marginTop: 4 },
  chipsWrap: { height: 56, justifyContent: "center" },
  chipsRow: { gap: spacing.sm, paddingHorizontal: spacing.lg, alignItems: "center" },
  chip: {
    height: 36,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.cream,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  chipSelected: { backgroundColor: colors.green },
  chipText: { color: colors.textPrimary, fontSize: 13, fontWeight: "600" },
  chipTextSelected: { color: colors.white },
  scroll: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl, paddingTop: spacing.sm },
  card: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    overflow: "hidden",
    marginBottom: spacing.md,
    ...shadows.soft,
  },
  cardImg: { width: "100%", height: 160 },
  cardImgOverlay: { position: "absolute", left: 0, right: 0, top: 80, height: 80 },
  badge: {
    position: "absolute",
    top: spacing.md,
    left: spacing.md,
    backgroundColor: colors.white,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  badgeText: { color: colors.green, fontSize: 11, fontWeight: "800", letterSpacing: 0.5 },
  cardBody: { padding: spacing.md, gap: 6 },
  cardTitle: { fontSize: 17, fontWeight: "800", color: colors.textPrimary, letterSpacing: -0.2 },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 4, flexWrap: "wrap", marginTop: 4 },
  meta: { ...typography.small, color: colors.textSecondary, fontWeight: "600" },
  footerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: spacing.sm,
  },
  rsvpCount: { ...typography.small, color: colors.textMuted, fontWeight: "600" },
  rsvpBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.cream,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
  },
  rsvpBtnActive: { backgroundColor: colors.green },
  rsvpBtnText: { color: colors.green, fontWeight: "700", fontSize: 13 },
  rsvpBtnTextActive: { color: colors.white },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  empty: { padding: spacing.xl, alignItems: "center", gap: spacing.md, marginTop: spacing.xxl },
  emptyFlower: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: colors.pinkSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyTitle: { ...typography.h3, color: colors.green, textAlign: "center" },
  emptySub: { ...typography.body, color: colors.textSecondary, textAlign: "center" },
});
