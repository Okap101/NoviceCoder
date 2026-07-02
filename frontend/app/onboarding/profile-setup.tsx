import { useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import {
  colors,
  radius,
  spacing,
  typography,
  shadows,
  GENERATIONS,
  INTERESTS,
  KREYOL_FLUENCY,
  LANGUAGES,
  RELATIONSHIP_GOALS,
} from "@/src/theme";
import { useAuth } from "@/src/context/AuthContext";

const STEPS = ["Basics", "Roots", "Values", "Interests"] as const;

export default function ProfileSetup() {
  const router = useRouter();
  const { user, updateUser } = useAuth();
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState(user?.name || "");
  const [age, setAge] = useState<string>(user?.age ? String(user.age) : "");
  const [gender, setGender] = useState<string | undefined>(user?.gender);
  const [seeking, setSeeking] = useState<string | undefined>((user as any)?.seeking);
  const [city, setCity] = useState<string>(user?.city || "");
  const [state, setState] = useState<string>(user?.state || "");

  const [generation, setGeneration] = useState<string | undefined>(user?.generation);
  const [languages, setLanguages] = useState<string[]>(user?.languages || ["English"]);
  const [kreyolFluency, setKreyolFluency] = useState<string | undefined>(user?.kreyol_fluency);

  const [relationshipGoal, setRelationshipGoal] = useState<string | undefined>(
    user?.relationship_goal,
  );
  const [religion, setReligion] = useState<string>(user?.religion || "");
  const [bio, setBio] = useState<string>(user?.bio || "");

  const [interests, setInterests] = useState<string[]>(user?.interests || []);

  const toggle = (list: string[], setList: (v: string[]) => void, item: string) => {
    if (list.includes(item)) setList(list.filter((x) => x !== item));
    else setList([...list, item]);
  };

  const canNext = useMemo(() => {
    if (step === 0) return name.trim().length > 0 && age && Number(age) >= 18 && gender && city.trim();
    if (step === 1) return !!generation && languages.length > 0;
    if (step === 2) return !!relationshipGoal;
    if (step === 3) return interests.length >= 3;
    return false;
  }, [step, name, age, gender, city, generation, languages, relationshipGoal, interests]);

  const handleNext = async () => {
    setError(null);
    if (step < STEPS.length - 1) {
      setStep(step + 1);
      return;
    }
    setBusy(true);
    try {
      await updateUser({
        name: name.trim(),
        age: Number(age),
        gender,
        seeking,
        city: city.trim(),
        state: state.trim(),
        generation: generation as any,
        languages,
        kreyol_fluency: kreyolFluency as any,
        relationship_goal: relationshipGoal as any,
        religion: religion.trim() || undefined,
        interests,
        bio: bio.trim() || undefined,
      });
      router.replace("/(tabs)/discover");
    } catch (e: any) {
      setError(e?.message || "Could not save profile.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <View style={styles.header}>
        <TouchableOpacity
          testID="onboarding-back"
          disabled={step === 0}
          onPress={() => setStep(Math.max(0, step - 1))}
          style={[styles.backBtn, step === 0 && { opacity: 0.3 }]}
        >
          <Ionicons name="chevron-back" size={22} color={colors.green} />
        </TouchableOpacity>
        <View style={styles.progressBar}>
          <View style={[styles.progressFill, { width: `${((step + 1) / STEPS.length) * 100}%` }]} />
        </View>
        <Text style={styles.stepIndicator} testID="onboarding-step-indicator">
          {step + 1}/{STEPS.length}
        </Text>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {step === 0 && (
            <View testID="onboarding-step-basics">
              <Text style={styles.title}>Let&apos;s start with you.</Text>
              <Text style={styles.subtitle}>The essentials so people know who they&apos;re meeting.</Text>
              <Field label="Your name">
                <TextInput
                  testID="onboarding-name-input"
                  value={name}
                  onChangeText={setName}
                  style={styles.input}
                  placeholder="First name"
                  placeholderTextColor={colors.textMuted}
                />
              </Field>
              <Field label="Age">
                <TextInput
                  testID="onboarding-age-input"
                  value={age}
                  onChangeText={(t) => setAge(t.replace(/[^0-9]/g, "").slice(0, 2))}
                  style={styles.input}
                  placeholder="18+"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="number-pad"
                />
              </Field>
              <Field label="I identify as">
                <PillRow
                  options={[
                    { key: "women", label: "Woman" },
                    { key: "men", label: "Man" },
                    { key: "nonbinary", label: "Non-binary" },
                  ]}
                  value={gender}
                  onChange={setGender}
                  testIDPrefix="gender"
                />
              </Field>
              <Field label="I'm looking to meet">
                <PillRow
                  options={[
                    { key: "women", label: "Women" },
                    { key: "men", label: "Men" },
                    { key: "everyone", label: "Everyone" },
                  ]}
                  value={seeking}
                  onChange={setSeeking}
                  testIDPrefix="seeking"
                />
              </Field>
              <View style={{ flexDirection: "row", gap: spacing.md }}>
                <View style={{ flex: 2 }}>
                  <Field label="City">
                    <TextInput
                      testID="onboarding-city-input"
                      value={city}
                      onChangeText={setCity}
                      style={styles.input}
                      placeholder="Brooklyn"
                      placeholderTextColor={colors.textMuted}
                    />
                  </Field>
                </View>
                <View style={{ flex: 1 }}>
                  <Field label="State">
                    <TextInput
                      testID="onboarding-state-input"
                      value={state}
                      onChangeText={setState}
                      style={styles.input}
                      placeholder="NY"
                      placeholderTextColor={colors.textMuted}
                      autoCapitalize="characters"
                      maxLength={2}
                    />
                  </Field>
                </View>
              </View>
            </View>
          )}

          {step === 1 && (
            <View testID="onboarding-step-roots">
              <Text style={styles.title}>Your Haitian story.</Text>
              <Text style={styles.subtitle}>
                Culture is at the heart of Choublak. Tell us how you connect.
              </Text>
              <Field label="Generation">
                <View style={styles.pillWrap}>
                  {GENERATIONS.map((g) => {
                    const sel = generation === g.key;
                    return (
                      <TouchableOpacity
                        key={g.key}
                        testID={`generation-pill-${g.key}`}
                        style={[styles.pill, sel && styles.pillSelected]}
                        onPress={() => setGeneration(g.key)}
                        activeOpacity={0.85}
                      >
                        <Text style={[styles.pillText, sel && styles.pillTextSelected]}>{g.label}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </Field>
              <Field label="Languages I speak">
                <View style={styles.pillWrap}>
                  {LANGUAGES.map((l) => {
                    const sel = languages.includes(l);
                    return (
                      <TouchableOpacity
                        key={l}
                        testID={`language-pill-${l.toLowerCase()}`}
                        style={[styles.pill, sel && styles.pillSelected]}
                        onPress={() => toggle(languages, setLanguages, l)}
                        activeOpacity={0.85}
                      >
                        <Text style={[styles.pillText, sel && styles.pillTextSelected]}>{l}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </Field>
              <Field label="My Kreyòl">
                <View style={styles.pillWrap}>
                  {KREYOL_FLUENCY.map((k) => {
                    const sel = kreyolFluency === k.key;
                    return (
                      <TouchableOpacity
                        key={k.key}
                        testID={`kreyol-pill-${k.key}`}
                        style={[styles.pill, sel && styles.pillSelected]}
                        onPress={() => setKreyolFluency(k.key)}
                        activeOpacity={0.85}
                      >
                        <Text style={[styles.pillText, sel && styles.pillTextSelected]}>{k.label}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </Field>
            </View>
          )}

          {step === 2 && (
            <View testID="onboarding-step-values">
              <Text style={styles.title}>Your intentions.</Text>
              <Text style={styles.subtitle}>Be honest — it saves everyone time.</Text>
              <Field label="I'm looking for">
                <View style={styles.pillWrap}>
                  {RELATIONSHIP_GOALS.map((g) => {
                    const sel = relationshipGoal === g.key;
                    return (
                      <TouchableOpacity
                        key={g.key}
                        testID={`goal-pill-${g.key}`}
                        style={[styles.pill, sel && styles.pillSelected]}
                        onPress={() => setRelationshipGoal(g.key)}
                        activeOpacity={0.85}
                      >
                        <Text style={[styles.pillText, sel && styles.pillTextSelected]}>{g.label}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </Field>
              <Field label="Faith / spirituality (optional)">
                <TextInput
                  testID="onboarding-religion-input"
                  value={religion}
                  onChangeText={setReligion}
                  style={styles.input}
                  placeholder="e.g. Catholic, Protestant, Spiritual"
                  placeholderTextColor={colors.textMuted}
                />
              </Field>
              <Field label="Short bio (optional)">
                <TextInput
                  testID="onboarding-bio-input"
                  value={bio}
                  onChangeText={setBio}
                  style={[styles.input, { height: 120, textAlignVertical: "top" }]}
                  placeholder="A sentence or two about you. Griot lover? Konpa Friday nights? Say it."
                  placeholderTextColor={colors.textMuted}
                  multiline
                  maxLength={280}
                />
              </Field>
            </View>
          )}

          {step === 3 && (
            <View testID="onboarding-step-interests">
              <Text style={styles.title}>Your vibe.</Text>
              <Text style={styles.subtitle}>Pick at least 3. This is how we match you.</Text>
              <View style={styles.pillWrap}>
                {INTERESTS.map((i) => {
                  const sel = interests.includes(i);
                  return (
                    <TouchableOpacity
                      key={i}
                      testID={`interest-pill-${i.toLowerCase().replace(/\s+/g, "-")}`}
                      style={[styles.pill, sel && styles.pillSelected]}
                      onPress={() => toggle(interests, setInterests, i)}
                      activeOpacity={0.85}
                    >
                      <Text style={[styles.pillText, sel && styles.pillTextSelected]}>{i}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <Text style={styles.hint} testID="interests-count">
                {interests.length} selected
              </Text>
            </View>
          )}

          {error ? <Text style={styles.error}>{error}</Text> : null}
        </ScrollView>
      </KeyboardAvoidingView>

      <View style={styles.footer}>
        <TouchableOpacity
          testID="onboarding-next-button"
          style={[styles.primaryBtn, !canNext && styles.primaryBtnDisabled]}
          onPress={handleNext}
          disabled={!canNext || busy}
          activeOpacity={0.88}
        >
          {busy ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <Text style={styles.primaryBtnText}>
              {step === STEPS.length - 1 ? "Bloom into Choublak" : "Continue"}
            </Text>
          )}
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={{ marginBottom: spacing.lg }}>
      <Text style={styles.label}>{label}</Text>
      {children}
    </View>
  );
}

function PillRow({
  options,
  value,
  onChange,
  testIDPrefix,
}: {
  options: { key: string; label: string }[];
  value: string | undefined;
  onChange: (v: string) => void;
  testIDPrefix: string;
}) {
  return (
    <View style={styles.pillWrap}>
      {options.map((o) => {
        const sel = value === o.key;
        return (
          <TouchableOpacity
            key={o.key}
            testID={`${testIDPrefix}-pill-${o.key}`}
            style={[styles.pill, sel && styles.pillSelected]}
            onPress={() => onChange(o.key)}
            activeOpacity={0.85}
          >
            <Text style={[styles.pillText, sel && styles.pillTextSelected]}>{o.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: colors.cream,
    alignItems: "center",
    justifyContent: "center",
  },
  progressBar: {
    flex: 1,
    height: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.cream,
    overflow: "hidden",
  },
  progressFill: { height: "100%", backgroundColor: colors.primary, borderRadius: radius.pill },
  stepIndicator: {
    ...typography.small,
    color: colors.green,
    fontWeight: "700",
    minWidth: 34,
    textAlign: "right",
  },
  scroll: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl },
  title: { ...typography.h2, color: colors.green, marginBottom: spacing.sm },
  subtitle: { ...typography.body, color: colors.textSecondary, marginBottom: spacing.xl },
  label: {
    ...typography.small,
    color: colors.green,
    fontWeight: "700",
    marginBottom: spacing.sm,
    marginLeft: spacing.xs,
  },
  input: {
    backgroundColor: colors.cream,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 14,
    fontSize: 16,
    color: colors.textPrimary,
  },
  pillWrap: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  pill: {
    backgroundColor: colors.cream,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
  },
  pillSelected: { backgroundColor: colors.green },
  pillText: { color: colors.textPrimary, fontSize: 14, fontWeight: "600" },
  pillTextSelected: { color: colors.white },
  hint: { ...typography.small, color: colors.textMuted, marginTop: spacing.md, textAlign: "center" },
  error: { color: colors.danger, ...typography.small, textAlign: "center", marginTop: spacing.md },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    backgroundColor: colors.bg,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  primaryBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingVertical: 18,
    alignItems: "center",
    ...shadows.medium,
  },
  primaryBtnDisabled: { backgroundColor: colors.pink, opacity: 0.7 },
  primaryBtnText: { color: colors.white, fontSize: 16, fontWeight: "800" },
});
