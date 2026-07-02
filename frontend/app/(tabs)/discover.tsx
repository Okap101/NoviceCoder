import { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ImageBackground,
  ActivityIndicator,
  Modal,
  Image,
  ScrollView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useRouter, useFocusEffect } from "expo-router";
import * as Haptics from "expo-haptics";

import { colors, radius, spacing, typography, shadows } from "@/src/theme";
import { api } from "@/src/api";
import { useAuth } from "@/src/context/AuthContext";

type Profile = {
  user_id: string;
  name: string;
  age: number;
  city: string;
  state: string;
  bio?: string;
  photos: string[];
  generation?: string;
  languages?: string[];
  interests: string[];
  compatibility: number;
  shared_interests: string[];
  verified?: boolean;
};

export default function Discover() {
  const router = useRouter();
  const { user } = useAuth();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [swiping, setSwiping] = useState(false);
  const [matchModal, setMatchModal] = useState<{ visible: boolean; match?: any }>({ visible: false });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await api.discover();
      setProfiles(r.profiles);
    } catch (e) {
      console.warn(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      if (profiles.length === 0 && !loading) load();
    }, [profiles.length, loading, load]),
  );

  const doSwipe = async (action: "like" | "pass" | "superlike") => {
    const current = profiles[0];
    if (!current || swiping) return;
    setSwiping(true);
    if (action !== "pass") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    setProfiles((prev) => prev.slice(1));
    try {
      const r = await api.swipe(current.user_id, action);
      if (r.is_match && r.match) {
        setMatchModal({ visible: true, match: r.match });
      }
    } catch (e) {
      console.warn(e);
    } finally {
      setSwiping(false);
    }
  };

  const doUndo = async () => {
    try {
      const r = await api.undoSwipe();
      if (r.ok) await load();
    } catch (e) {
      console.warn(e);
    }
  };

  const current = profiles[0];
  const next = profiles[1];

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <View>
          <Text style={styles.brand} testID="discover-brand">
            Choublak
          </Text>
          <Text style={styles.hello}>Bonjou, {user?.name?.split(" ")[0] || "friend"} 🌺</Text>
        </View>
        <TouchableOpacity
          testID="discover-refresh"
          style={styles.iconBtn}
          onPress={load}
        >
          <Ionicons name="refresh" size={20} color={colors.green} />
        </TouchableOpacity>
      </View>

      <View style={styles.deckWrap} testID="discover-deck">
        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator color={colors.primary} size="large" />
          </View>
        ) : !current ? (
          <EmptyState onRefresh={load} />
        ) : (
          <>
            {next ? <ProfileCard profile={next} isBackground /> : null}
            <ProfileCard profile={current} />
          </>
        )}
      </View>

      {current ? (
        <View style={styles.actions} testID="discover-actions">
          <ActionButton
            testID="undo-button"
            onPress={doUndo}
            icon="arrow-undo"
            color={colors.textSecondary}
            bg={colors.cream}
            size={52}
          />
          <ActionButton
            testID="pass-button"
            onPress={() => doSwipe("pass")}
            icon="close"
            color={colors.textPrimary}
            bg={colors.white}
            size={64}
          />
          <ActionButton
            testID="superlike-button"
            onPress={() => doSwipe("superlike")}
            icon="star"
            color={colors.white}
            bg={colors.green}
            size={56}
          />
          <ActionButton
            testID="like-button"
            onPress={() => doSwipe("like")}
            icon="heart"
            color={colors.white}
            bg={colors.primary}
            size={64}
          />
        </View>
      ) : null}

      {/* Match modal */}
      <Modal visible={matchModal.visible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <LinearGradient
            colors={[colors.primary, colors.primaryDark]}
            style={styles.modalCard}
          >
            <Text style={styles.modalKicker}>It&apos;s a Bloom!</Text>
            <Text style={styles.modalTitle}>You matched with {matchModal.match?.other?.name}</Text>
            {matchModal.match?.other?.photos?.[0] ? (
              <Image
                source={{ uri: matchModal.match.other.photos[0] }}
                style={styles.modalAvatar}
              />
            ) : null}
            <Text style={styles.modalSub}>Say bonjou. Nou pral gen bèl konvèsasyon.</Text>
            <TouchableOpacity
              testID="modal-chat-button"
              style={styles.modalPrimary}
              onPress={() => {
                setMatchModal({ visible: false });
                router.push(`/chat/${matchModal.match.match_id}`);
              }}
            >
              <Text style={styles.modalPrimaryText}>Start chatting</Text>
            </TouchableOpacity>
            <TouchableOpacity
              testID="modal-keep-swiping-button"
              onPress={() => setMatchModal({ visible: false })}
              style={styles.modalGhost}
            >
              <Text style={styles.modalGhostText}>Keep exploring</Text>
            </TouchableOpacity>
          </LinearGradient>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function ActionButton({
  testID,
  onPress,
  icon,
  color,
  bg,
  size,
}: {
  testID: string;
  onPress: () => void;
  icon: any;
  color: string;
  bg: string;
  size: number;
}) {
  return (
    <TouchableOpacity
      testID={testID}
      onPress={onPress}
      activeOpacity={0.85}
      style={[
        styles.actionBtn,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: bg },
      ]}
    >
      <Ionicons name={icon} size={size * 0.42} color={color} />
    </TouchableOpacity>
  );
}

function ProfileCard({ profile, isBackground }: { profile: Profile; isBackground?: boolean }) {
  return (
    <View
      style={[styles.card, isBackground && styles.cardBack]}
      testID={isBackground ? `profile-card-next-${profile.user_id}` : `profile-card-${profile.user_id}`}
    >
      <ImageBackground
        source={{ uri: profile.photos?.[0] || "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=800" }}
        style={styles.cardImage}
        imageStyle={{ borderRadius: radius.lg }}
      >
        <LinearGradient
          colors={["transparent", "rgba(26,26,26,0.15)", "rgba(26,26,26,0.85)"]}
          style={[StyleSheet.absoluteFillObject, { borderRadius: radius.lg }]}
          locations={[0.35, 0.6, 1]}
        />
        <View style={styles.compatBadge}>
          <Ionicons name="flower" size={12} color={colors.white} />
          <Text style={styles.compatText}>{profile.compatibility}% bloom</Text>
        </View>
        <View style={styles.cardBody}>
          <View style={styles.cardNameRow}>
            <Text style={styles.cardName} numberOfLines={1}>
              {profile.name}, {profile.age}
            </Text>
            {profile.verified ? (
              <Ionicons name="checkmark-circle" size={20} color={colors.pink} />
            ) : null}
          </View>
          <View style={styles.cardMetaRow}>
            <Ionicons name="location-outline" size={14} color={colors.white} />
            <Text style={styles.cardMeta} numberOfLines={1}>
              {profile.city}
              {profile.state ? `, ${profile.state}` : ""}
            </Text>
            {profile.generation ? (
              <>
                <Text style={styles.cardDot}>·</Text>
                <Text style={styles.cardMeta} numberOfLines={1}>
                  {profile.generation.replace(/-/g, " ")}
                </Text>
              </>
            ) : null}
          </View>
          {profile.bio ? (
            <Text style={styles.cardBio} numberOfLines={2}>
              {profile.bio}
            </Text>
          ) : null}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            {(profile.shared_interests?.length ? profile.shared_interests : profile.interests || [])
              .slice(0, 5)
              .map((i) => (
                <View key={i} style={styles.chip}>
                  <Text style={styles.chipText}>{i}</Text>
                </View>
              ))}
          </ScrollView>
        </View>
      </ImageBackground>
    </View>
  );
}

function EmptyState({ onRefresh }: { onRefresh: () => void }) {
  return (
    <View style={styles.empty} testID="discover-empty">
      <View style={styles.emptyFlower}>
        <Ionicons name="flower" size={48} color={colors.primary} />
      </View>
      <Text style={styles.emptyTitle}>You&apos;ve seen everyone for now.</Text>
      <Text style={styles.emptySub}>
        New blooms open every day. Check back soon or explore Konbit events to meet folks IRL.
      </Text>
      <TouchableOpacity style={styles.emptyBtn} onPress={onRefresh} testID="discover-empty-refresh">
        <Text style={styles.emptyBtnText}>Refresh</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  brand: { fontSize: 22, fontWeight: "800", color: colors.primary, letterSpacing: -0.3 },
  hello: { ...typography.small, color: colors.textSecondary, marginTop: 2 },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: colors.cream,
    alignItems: "center",
    justifyContent: "center",
  },
  deckWrap: { flex: 1, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  card: { flex: 1, borderRadius: radius.lg, backgroundColor: colors.cream, ...shadows.medium },
  cardBack: {
    position: "absolute",
    top: spacing.md,
    left: spacing.lg + 12,
    right: spacing.lg + 12,
    bottom: spacing.md,
    opacity: 0.6,
    transform: [{ scale: 0.96 }],
  },
  cardImage: { flex: 1, borderRadius: radius.lg, overflow: "hidden", justifyContent: "space-between" },
  compatBadge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    margin: spacing.md,
    backgroundColor: "rgba(217,56,70,0.9)",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  compatText: { color: colors.white, fontSize: 12, fontWeight: "800" },
  cardBody: { padding: spacing.lg, gap: 6 },
  cardNameRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  cardName: { color: colors.white, fontSize: 28, fontWeight: "800", letterSpacing: -0.3 },
  cardMetaRow: { flexDirection: "row", alignItems: "center", gap: 4, flexWrap: "wrap" },
  cardMeta: { color: colors.white, fontSize: 13, fontWeight: "500", opacity: 0.95 },
  cardDot: { color: colors.white, fontSize: 13 },
  cardBio: { color: colors.white, fontSize: 13, lineHeight: 18, opacity: 0.9, marginTop: 4 },
  chipRow: { gap: spacing.sm, marginTop: 10, paddingRight: spacing.md },
  chip: {
    backgroundColor: "rgba(255,255,255,0.18)",
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
    flexShrink: 0,
  },
  chipText: { color: colors.white, fontSize: 12, fontWeight: "600" },
  actions: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  actionBtn: {
    alignItems: "center",
    justifyContent: "center",
    ...shadows.medium,
  },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.xl,
    gap: spacing.md,
  },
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
  emptyBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    marginTop: spacing.md,
  },
  emptyBtnText: { color: colors.white, fontWeight: "800" },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(26,26,26,0.75)",
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.lg,
  },
  modalCard: {
    width: "100%",
    borderRadius: radius.xl,
    padding: spacing.xl,
    alignItems: "center",
    gap: spacing.md,
  },
  modalKicker: {
    color: colors.white,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 2,
    opacity: 0.85,
  },
  modalTitle: {
    color: colors.white,
    fontSize: 26,
    fontWeight: "800",
    textAlign: "center",
    letterSpacing: -0.3,
  },
  modalAvatar: { width: 120, height: 120, borderRadius: 60, borderWidth: 4, borderColor: colors.white },
  modalSub: { color: colors.white, opacity: 0.9, textAlign: "center", fontSize: 15 },
  modalPrimary: {
    backgroundColor: colors.white,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.xl,
    paddingVertical: 16,
    marginTop: spacing.md,
    minWidth: 220,
    alignItems: "center",
  },
  modalPrimaryText: { color: colors.primary, fontWeight: "800", fontSize: 16 },
  modalGhost: { paddingVertical: 10 },
  modalGhostText: { color: colors.white, fontWeight: "700", opacity: 0.9 },
});
