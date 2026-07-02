import { useEffect } from "react";
import { View, ActivityIndicator, StyleSheet, Platform } from "react-native";
import { useRouter } from "expo-router";
import * as Linking from "expo-linking";

import { useAuth } from "@/src/context/AuthContext";
import { colors } from "@/src/theme";

export default function Index() {
  const router = useRouter();
  const { user, loading, applyGoogleSession, refresh } = useAuth();

  // Handle Google auth redirect (session_id in URL hash on web / deep link on mobile)
  useEffect(() => {
    const processSessionId = async (url: string | null) => {
      if (!url) return;
      const hashIdx = url.indexOf("#session_id=");
      const queryIdx = url.indexOf("?session_id=");
      let sessionId: string | null = null;
      if (hashIdx >= 0) sessionId = url.substring(hashIdx + "#session_id=".length).split("&")[0];
      else if (queryIdx >= 0) sessionId = url.substring(queryIdx + "?session_id=".length).split("&")[0];
      if (!sessionId) return;
      try {
        await applyGoogleSession(sessionId);
        if (Platform.OS === "web" && typeof window !== "undefined") {
          window.history.replaceState(null, "", window.location.pathname);
        }
      } catch (e) {
        console.warn("Google session apply failed:", e);
      }
    };

    if (Platform.OS === "web" && typeof window !== "undefined") {
      const href = window.location.href;
      if (href.includes("session_id=")) processSessionId(href);
    } else {
      Linking.getInitialURL().then(processSessionId);
      const sub = Linking.addEventListener("url", (e) => processSessionId(e.url));
      return () => sub.remove();
    }
  }, [applyGoogleSession]);

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/welcome");
    } else if (!user.profile_complete) {
      router.replace("/onboarding/profile-setup");
    } else {
      router.replace("/(tabs)/discover");
    }
  }, [loading, user, router]);

  return (
    <View style={styles.container} testID="splash-screen">
      <ActivityIndicator size="large" color={colors.primary} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.bg,
  },
});
