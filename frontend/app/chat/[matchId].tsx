import { useCallback, useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  FlatList,
  Image,
  ActivityIndicator,
  ScrollView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { colors, radius, spacing, typography, shadows } from "@/src/theme";
import { api } from "@/src/api";
import { useAuth } from "@/src/context/AuthContext";

type Msg = {
  message_id: string;
  match_id: string;
  sender_id: string;
  text: string;
  created_at: string;
};

export default function Chat() {
  const router = useRouter();
  const { user } = useAuth();
  const { matchId } = useLocalSearchParams<{ matchId: string }>();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [other, setOther] = useState<any>(null);
  const [icebreakers, setIcebreakers] = useState<string[]>([]);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const listRef = useRef<FlatList>(null);

  const load = useCallback(async () => {
    if (!matchId) return;
    try {
      const r = await api.getMessages(matchId);
      setMessages(r.messages);
      setOther(r.other);
      setIcebreakers(r.icebreakers);
    } catch (e) {
      console.warn(e);
    } finally {
      setLoading(false);
    }
  }, [matchId]);

  useEffect(() => {
    load();
  }, [load]);

  const send = async (override?: string) => {
    const body = (override ?? text).trim();
    if (!body || !matchId || sending) return;
    setSending(true);
    setText("");
    // Optimistic append
    const optimistic: Msg = {
      message_id: `tmp_${Date.now()}`,
      match_id: matchId,
      sender_id: user?.user_id || "me",
      text: body,
      created_at: new Date().toISOString(),
    };
    setMessages((m) => [...m, optimistic]);
    setIcebreakers([]);
    try {
      const r = await api.sendMessage(matchId, body);
      setMessages((m) => m.map((x) => (x.message_id === optimistic.message_id ? r.message : x)));
    } catch (e) {
      // Roll back on failure
      setMessages((m) => m.filter((x) => x.message_id !== optimistic.message_id));
      setText(body);
    } finally {
      setSending(false);
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 60);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <ActivityIndicator style={{ marginTop: spacing.xxl }} color={colors.primary} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity testID="chat-back" onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={22} color={colors.green} />
        </TouchableOpacity>
        <Image
          source={{ uri: other?.photos?.[0] || "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=200" }}
          style={styles.headerAvatar}
        />
        <View style={{ flex: 1 }}>
          <Text style={styles.headerName} testID="chat-other-name">
            {other?.name || "Match"}
          </Text>
          {other?.city ? (
            <Text style={styles.headerMeta}>
              {other.city}
              {other.state ? `, ${other.state}` : ""}
            </Text>
          ) : null}
        </View>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
        keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 0}
      >
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(m) => m.message_id}
          contentContainerStyle={styles.msgList}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
          renderItem={({ item }) => {
            const mine = item.sender_id === user?.user_id;
            return (
              <View style={[styles.bubbleWrap, mine ? styles.bubbleRight : styles.bubbleLeft]}>
                <View style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleTheirs]}>
                  <Text style={[styles.bubbleText, mine ? { color: colors.white } : { color: colors.textPrimary }]}>
                    {item.text}
                  </Text>
                </View>
              </View>
            );
          }}
          ListEmptyComponent={
            <View style={styles.emptyMsg}>
              <Ionicons name="chatbubbles" size={40} color={colors.pink} />
              <Text style={styles.emptyText}>
                Say bonjou to {other?.name?.split(" ")[0]}. Try one of the icebreakers below.
              </Text>
            </View>
          }
        />

        {icebreakers.length > 0 ? (
          <View style={styles.iceWrap}>
            <Text style={styles.iceLabel}>Icebreakers</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.iceRow}>
              {icebreakers.map((q) => (
                <TouchableOpacity
                  key={q}
                  testID={`icebreaker-${q.slice(0, 12)}`}
                  style={styles.iceChip}
                  onPress={() => send(q)}
                  activeOpacity={0.85}
                >
                  <Text style={styles.iceChipText} numberOfLines={2}>
                    {q}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        ) : null}

        <View style={styles.composer}>
          <TextInput
            testID="chat-input"
            value={text}
            onChangeText={setText}
            placeholder="Write a message..."
            placeholderTextColor={colors.textMuted}
            style={styles.input}
            multiline
          />
          <TouchableOpacity
            testID="chat-send"
            onPress={() => send()}
            disabled={sending || !text.trim()}
            style={[styles.sendBtn, (!text.trim() || sending) && { opacity: 0.5 }]}
            activeOpacity={0.85}
          >
            <Ionicons name="send" size={18} color={colors.white} />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.white,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.cream,
    alignItems: "center",
    justifyContent: "center",
  },
  headerAvatar: { width: 40, height: 40, borderRadius: 20 },
  headerName: { fontSize: 16, fontWeight: "800", color: colors.textPrimary },
  headerMeta: { ...typography.small, color: colors.textSecondary },
  msgList: { padding: spacing.lg, gap: 4, flexGrow: 1 },
  bubbleWrap: { marginVertical: 3, maxWidth: "80%" },
  bubbleLeft: { alignSelf: "flex-start" },
  bubbleRight: { alignSelf: "flex-end" },
  bubble: {
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderRadius: radius.lg,
  },
  bubbleMine: { backgroundColor: colors.primary, borderBottomRightRadius: 4 },
  bubbleTheirs: { backgroundColor: colors.cream, borderBottomLeftRadius: 4 },
  bubbleText: { fontSize: 15, lineHeight: 20 },
  emptyMsg: {
    padding: spacing.xl,
    alignItems: "center",
    gap: spacing.sm,
    marginTop: spacing.xl,
  },
  emptyText: { color: colors.textSecondary, textAlign: "center", maxWidth: 260 },
  iceWrap: {
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.bg,
  },
  iceLabel: {
    ...typography.overline,
    color: colors.textSecondary,
    marginLeft: spacing.lg,
    marginBottom: 6,
  },
  iceRow: { paddingHorizontal: spacing.lg, gap: spacing.sm },
  iceChip: {
    backgroundColor: colors.pinkSoft,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    maxWidth: 240,
    flexShrink: 0,
  },
  iceChipText: { color: colors.green, fontSize: 13, fontWeight: "600" },
  composer: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: spacing.sm,
    padding: spacing.md,
    paddingBottom: Platform.OS === "ios" ? spacing.md : spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.white,
  },
  input: {
    flex: 1,
    backgroundColor: colors.cream,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: Platform.OS === "ios" ? 12 : 8,
    fontSize: 15,
    color: colors.textPrimary,
    maxHeight: 120,
    minHeight: 44,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    ...shadows.soft,
  },
});
