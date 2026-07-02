import { useEffect, useState } from "react";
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
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";

import { colors, radius, spacing, typography, shadows } from "@/src/theme";
import { api } from "@/src/api";

export default function EventDetail() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [event, setEvent] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const r = await api.listEvents();
        setEvent(r.events.find((e) => e.event_id === id));
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  const toggleRsvp = async () => {
    if (!event) return;
    setEvent({
      ...event,
      is_rsvped: !event.is_rsvped,
      rsvp_count: event.rsvp_count + (event.is_rsvped ? -1 : 1),
    });
    try {
      await api.rsvpEvent(event.event_id);
    } catch (e) {
      // revert on error
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <ActivityIndicator style={{ marginTop: spacing.xxl }} color={colors.primary} />
      </SafeAreaView>
    );
  }

  if (!event) {
    return (
      <SafeAreaView style={styles.safe}>
        <Text style={{ padding: spacing.lg, color: colors.textSecondary }}>Event not found.</Text>
      </SafeAreaView>
    );
  }

  const date = new Date(event.date_iso);
  const dateStr = date.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
  const timeStr = date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

  return (
    <View style={styles.safe} testID={`event-detail-${event.event_id}`}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <View>
          <Image source={{ uri: event.image_url }} style={styles.hero} />
          <LinearGradient
            colors={["rgba(26,26,26,0.55)", "transparent", "rgba(26,26,26,0.7)"]}
            style={StyleSheet.absoluteFill}
          />
          <SafeAreaView style={styles.heroOverlay} edges={["top"]}>
            <TouchableOpacity testID="event-back" onPress={() => router.back()} style={styles.backBtn}>
              <Ionicons name="chevron-back" size={22} color={colors.white} />
            </TouchableOpacity>
          </SafeAreaView>
        </View>

        <View style={styles.body}>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{event.category.replace(/-/g, " ")}</Text>
          </View>
          <Text style={styles.title}>{event.title}</Text>
          <View style={styles.metaCard}>
            <View style={styles.metaRow}>
              <View style={styles.metaIcon}><Ionicons name="calendar" size={16} color={colors.white} /></View>
              <View>
                <Text style={styles.metaLabel}>{dateStr}</Text>
                <Text style={styles.metaSub}>{timeStr}</Text>
              </View>
            </View>
            <View style={styles.metaRow}>
              <View style={styles.metaIcon}><Ionicons name="location" size={16} color={colors.white} /></View>
              <View>
                <Text style={styles.metaLabel}>{event.city}, {event.state}</Text>
                <Text style={styles.metaSub}>{event.rsvp_count} going</Text>
              </View>
            </View>
          </View>
          <Text style={styles.sectionTitle}>About this event</Text>
          <Text style={styles.desc}>{event.description}</Text>
        </View>
      </ScrollView>

      <SafeAreaView edges={["bottom"]} style={styles.footer}>
        <TouchableOpacity
          testID="rsvp-toggle"
          style={[styles.rsvpBtn, event.is_rsvped && styles.rsvpBtnActive]}
          onPress={toggleRsvp}
          activeOpacity={0.88}
        >
          <Ionicons
            name={event.is_rsvped ? "checkmark-circle" : "add-circle"}
            size={20}
            color={colors.white}
          />
          <Text style={styles.rsvpText}>{event.is_rsvped ? "You're going" : "RSVP — I'm in"}</Text>
        </TouchableOpacity>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  hero: { width: "100%", height: 320 },
  heroOverlay: { position: "absolute", top: 0, left: 0, right: 0, padding: spacing.md },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(0,0,0,0.35)",
    alignItems: "center",
    justifyContent: "center",
  },
  body: { padding: spacing.lg, gap: spacing.md },
  badge: {
    alignSelf: "flex-start",
    backgroundColor: colors.pinkSoft,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
  },
  badgeText: { color: colors.primary, fontWeight: "800", fontSize: 12, textTransform: "capitalize" },
  title: { ...typography.h1, color: colors.green, fontSize: 28 },
  metaCard: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.md,
    ...shadows.soft,
  },
  metaRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  metaIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.green,
    alignItems: "center",
    justifyContent: "center",
  },
  metaLabel: { fontSize: 15, fontWeight: "700", color: colors.textPrimary },
  metaSub: { ...typography.small, color: colors.textSecondary },
  sectionTitle: { ...typography.overline, color: colors.textSecondary, marginTop: spacing.md },
  desc: { ...typography.body, color: colors.textPrimary, lineHeight: 22 },
  footer: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    padding: spacing.md,
    backgroundColor: colors.bg,
  },
  rsvpBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingVertical: 16,
    ...shadows.medium,
  },
  rsvpBtnActive: { backgroundColor: colors.green },
  rsvpText: { color: colors.white, fontWeight: "800", fontSize: 16 },
});
