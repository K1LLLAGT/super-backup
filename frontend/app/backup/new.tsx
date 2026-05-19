import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  CalendarDays,
  ChevronLeft,
  Cloud,
  CloudOff,
  Eye,
  EyeOff,
  FolderTree,
  Image as ImageIcon,
  Lock,
  MessageSquare,
  NotebookPen,
  Play,
  Users,
} from "lucide-react-native";

import { theme } from "@/src/lib/theme";
import {
  addBackup,
  BackupFormat,
  Category,
  getSettings,
  humanSize as humanSizeLocal,
} from "@/src/lib/store";
import { BackupCloudError, runBackup } from "@/src/lib/backup";

type Option = { key: Category; label: string; Icon: any; hint: string; warn?: boolean };

const OPTIONS: Option[] = [
  { key: "contacts", label: "Contacts", Icon: Users, hint: "Names · Phones · Emails" },
  { key: "photos", label: "Photos & Media", Icon: ImageIcon, hint: "Metadata index of gallery" },
  { key: "calendar", label: "Calendar", Icon: CalendarDays, hint: "Events ±12 months" },
  { key: "notes", label: "Notes", Icon: NotebookPen, hint: "In-app notes" },
  { key: "files", label: "Files", Icon: FolderTree, hint: "App-accessible storage" },
  { key: "sms", label: "SMS & Calls", Icon: MessageSquare, hint: "Unlocked after Emergent Publish", warn: true },
];

const FORMATS: BackupFormat[] = ["json", "csv", "txt"];

export default function NewBackup() {
  const router = useRouter();
  const params = useLocalSearchParams<{ only?: string }>();
  const [name, setName] = useState("");
  const [selected, setSelected] = useState<Set<Category>>(
    () => new Set<Category>(["contacts", "calendar", "notes"]),
  );
  const [format, setFormat] = useState<BackupFormat>("json");
  const [zipped, setZipped] = useState(true);
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState<string>("");
  const [progress, setProgress] = useState({ current: 0, total: 0 });
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [successMsg, setSuccessMsg] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [uploadCloud, setUploadCloud] = useState(false);
  const [webdavReady, setWebdavReady] = useState(false);

  useEffect(() => {
    (async () => {
      const s = await getSettings();
      setFormat(s.defaultFormat);
      setZipped(s.defaultZip);
      setWebdavReady(!!(s.webdav.enabled && s.webdav.baseUrl && s.webdav.username));
      if (params.only) {
        setSelected(new Set([params.only as Category]));
      }
    })();
  }, [params.only]);

  const toggle = (k: Category) => {
    const next = new Set(selected);
    if (next.has(k)) next.delete(k);
    else next.add(k);
    setSelected(next);
  };

  const canStart = selected.size > 0 && !busy;
  const ratio = progress.total > 0 ? progress.current / progress.total : 0;

  const summaryText = useMemo(() => {
    const list = Array.from(selected);
    return list.length ? list.join(", ") : "Select at least one category";
  }, [selected]);

  const start = async () => {
    if (!canStart) return;
    setBusy(true);
    setErrorMsg("");
    setSuccessMsg("");
    try {
      const settings = await getSettings();
      const cloud =
        uploadCloud && webdavReady
          ? ({ provider: "webdav" as const, config: settings.webdav })
          : undefined;
      const rec = await runBackup({
        name: name.trim(),
        categories: Array.from(selected),
        format,
        zipped,
        password: password.length ? password : undefined,
        cloud,
        onProgress: ({ step: s, current, total }) => {
          setStep(s);
          setProgress({ current, total });
        },
      });
      await addBackup(rec);
      setBusy(false);
      setSuccessMsg(
        `${rec.name} saved · ${humanSizeLocal(rec.sizeBytes)}${
          rec.encrypted ? " · encrypted" : ""
        }${rec.cloud ? " · uploaded" : ""}`,
      );
      setTimeout(() => {
        router.replace({ pathname: "/backup/[id]", params: { id: rec.id } });
      }, 700);
    } catch (e: any) {
      setBusy(false);
      if (e instanceof BackupCloudError) {
        await addBackup(e.record);
        setErrorMsg(
          `Local backup saved, but cloud upload failed: ${e.message}. You can retry from the backup detail screen.`,
        );
        setTimeout(() => {
          router.replace({
            pathname: "/backup/[id]",
            params: { id: e.record.id },
          });
        }, 1200);
        return;
      }
      setErrorMsg(e?.message ?? "Backup failed. Please try again.");
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <Pressable
          testID="close-new-backup"
          onPress={() => router.back()}
          hitSlop={12}
          style={styles.back}
        >
          <ChevronLeft size={22} color={theme.text.primary} />
        </Pressable>
        <Text style={styles.title}>New Backup</Text>
        <View style={{ width: 32 }} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 140 }}>
        <Text style={styles.overline}>Name</Text>
        <TextInput
          testID="backup-name-input"
          value={name}
          onChangeText={setName}
          placeholder="My Snapshot (optional)"
          placeholderTextColor={theme.text.tertiary}
          style={styles.input}
        />

        <Text style={styles.overline}>What to include</Text>
        <View style={styles.card}>
          {OPTIONS.map((o, i) => {
            const active = selected.has(o.key);
            return (
              <Pressable
                key={o.key}
                testID={`option-${o.key}`}
                onPress={() => toggle(o.key)}
                style={[
                  styles.optionRow,
                  i !== OPTIONS.length - 1 && styles.optionDivider,
                ]}
              >
                <View style={[styles.optIcon, active && styles.optIconActive]}>
                  <o.Icon size={18} color={active ? theme.text.primary : theme.text.secondary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.optLabel}>{o.label}</Text>
                  <Text style={[styles.optHint, o.warn && { color: theme.accent.warning }]}>
                    {o.hint}
                  </Text>
                </View>
                <View
                  testID={`option-check-${o.key}`}
                  style={[styles.check, active && styles.checkActive]}
                >
                  {active ? <View style={styles.checkDot} /> : null}
                </View>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.overline}>Format</Text>
        <View style={styles.segment}>
          {FORMATS.map((f) => {
            const active = format === f;
            return (
              <Pressable
                key={f}
                testID={`format-${f}`}
                onPress={() => setFormat(f)}
                style={[styles.segmentItem, active && styles.segmentActive]}
              >
                <Text style={[styles.segmentText, active && { color: theme.text.primary }]}>
                  {f.toUpperCase()}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={[styles.card, { marginTop: 14 }]}>
          <View style={styles.optionRow}>
            <View style={styles.optIcon}>
              <FolderTree size={18} color={theme.text.secondary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.optLabel}>Compress to ZIP</Text>
              <Text style={styles.optHint}>One archive containing each category file</Text>
            </View>
            <Switch
              testID="zip-toggle"
              value={zipped}
              onValueChange={setZipped}
              trackColor={{ false: "#2A2D35", true: theme.accent.primary }}
              thumbColor="#fff"
            />
          </View>
        </View>

        <Text style={styles.overline}>Encryption</Text>
        <View style={styles.card}>
          <View style={styles.optionRow}>
            <View style={styles.optIcon}>
              <Lock size={18} color={theme.text.secondary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.optLabel}>Password (optional)</Text>
              <Text style={styles.optHint}>
                {zipped
                  ? "AES-256 + PBKDF2 · file saved as .zip.enc"
                  : "Requires ZIP — enable Compress to encrypt"}
              </Text>
            </View>
          </View>
          <View style={styles.passwordWrap}>
            <TextInput
              testID="password-input"
              value={password}
              onChangeText={setPassword}
              placeholder={zipped ? "Leave empty to skip" : "Enable ZIP first"}
              placeholderTextColor={theme.text.tertiary}
              secureTextEntry={!passwordVisible}
              editable={zipped}
              autoCapitalize="none"
              autoCorrect={false}
              style={styles.passwordInput}
            />
            <Pressable
              testID="toggle-password-visibility"
              onPress={() => setPasswordVisible((v) => !v)}
              style={styles.eyeBtn}
              hitSlop={8}
            >
              {passwordVisible ? (
                <EyeOff size={16} color={theme.text.secondary} />
              ) : (
                <Eye size={16} color={theme.text.secondary} />
              )}
            </Pressable>
          </View>
        </View>

        <Text style={styles.overline}>Cloud Upload</Text>
        <View style={styles.card}>
          <View style={styles.optionRow}>
            <View style={styles.optIcon}>
              {webdavReady ? (
                <Cloud size={18} color={theme.text.secondary} />
              ) : (
                <CloudOff size={18} color={theme.text.tertiary} />
              )}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.optLabel}>
                {webdavReady ? "Upload to WebDAV" : "WebDAV not configured"}
              </Text>
              <Text style={styles.optHint}>
                {webdavReady
                  ? "Send a copy to your WebDAV / Nextcloud server"
                  : "Add server details in Settings → Cloud"}
              </Text>
            </View>
            <Switch
              testID="cloud-toggle"
              value={uploadCloud && webdavReady}
              onValueChange={(v) => setUploadCloud(v)}
              disabled={!webdavReady}
              trackColor={{ false: "#2A2D35", true: theme.accent.primary }}
              thumbColor="#fff"
            />
          </View>
        </View>

        <Text style={styles.summary}>Selected: {summaryText}</Text>

        {errorMsg ? (
          <View style={styles.banner} testID="backup-error-banner">
            <Text style={styles.bannerErr}>{errorMsg}</Text>
          </View>
        ) : null}
        {successMsg ? (
          <View style={[styles.banner, styles.bannerSuccess]} testID="backup-success-banner">
            <Text style={styles.bannerOk}>{successMsg}</Text>
          </View>
        ) : null}
      </ScrollView>

      <View style={styles.footer}>
        {busy ? (
          <View style={styles.progressWrap}>
            <View style={styles.progressTrack}>
              <View style={[styles.progressBar, { width: `${Math.max(8, ratio * 100)}%` }]} />
            </View>
            <View style={styles.progressMeta}>
              <ActivityIndicator color={theme.text.primary} size="small" />
              <Text style={styles.progressText}>{step}</Text>
            </View>
          </View>
        ) : (
          <Pressable
            testID="start-backup"
            disabled={!canStart}
            onPress={start}
            style={({ pressed }) => [
              styles.cta,
              !canStart && { opacity: 0.5 },
              pressed && { transform: [{ scale: 0.98 }] },
            ]}
          >
            <Play size={16} color="#fff" />
            <Text style={styles.ctaText}>Start Backup</Text>
          </Pressable>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.bg.base },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingTop: 6,
    paddingBottom: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: theme.border.default,
  },
  back: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },
  title: { color: theme.text.primary, fontWeight: "800", fontSize: 18 },
  overline: {
    color: theme.text.tertiary,
    fontSize: 11,
    letterSpacing: 2,
    textTransform: "uppercase",
    fontWeight: "700",
    marginTop: 18,
    marginBottom: 10,
  },
  input: {
    backgroundColor: theme.bg.surface,
    color: theme.text.primary,
    borderRadius: theme.radius.button,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.border.default,
  },
  card: {
    backgroundColor: theme.bg.surface,
    borderRadius: theme.radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.border.default,
    overflow: "hidden",
  },
  optionRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 12,
  },
  optionDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.border.default },
  optIcon: {
    width: 36,
    height: 36,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.bg.elevated,
  },
  optIconActive: { backgroundColor: "rgba(37,99,235,0.18)" },
  optLabel: { color: theme.text.primary, fontWeight: "600", fontSize: 14 },
  optHint: { color: theme.text.tertiary, fontSize: 11, marginTop: 2 },
  check: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: theme.border.strong,
    alignItems: "center",
    justifyContent: "center",
  },
  checkActive: { borderColor: theme.accent.primary, backgroundColor: theme.accent.primary },
  checkDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "#fff" },
  segment: {
    flexDirection: "row",
    backgroundColor: theme.bg.surface,
    borderRadius: 10,
    padding: 4,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.border.default,
  },
  segmentItem: { flex: 1, paddingVertical: 10, alignItems: "center", borderRadius: 7 },
  segmentActive: { backgroundColor: theme.accent.primary },
  segmentText: { color: theme.text.secondary, fontWeight: "700", fontSize: 12, letterSpacing: 0.8 },
  summary: { color: theme.text.tertiary, fontSize: 12, marginTop: 18, fontStyle: "italic" },
  footer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    padding: 16,
    paddingBottom: 28,
    backgroundColor: "rgba(10,11,14,0.95)",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: theme.border.default,
  },
  cta: {
    backgroundColor: theme.accent.primary,
    borderRadius: theme.radius.button,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  ctaText: { color: "#fff", fontWeight: "700", letterSpacing: 0.4, fontSize: 15 },
  progressWrap: { paddingVertical: 4 },
  progressTrack: { height: 6, backgroundColor: theme.bg.elevated, borderRadius: 999, overflow: "hidden" },
  progressBar: { height: "100%", backgroundColor: theme.accent.primary, borderRadius: 999 },
  progressMeta: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 10 },
  progressText: { color: theme.text.secondary, fontSize: 12, fontFamily: theme.font.mono },
  banner: {
    marginTop: 16,
    padding: 12,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(239,68,68,0.5)",
    backgroundColor: "rgba(239,68,68,0.1)",
  },
  bannerSuccess: { borderColor: "rgba(16,185,129,0.5)", backgroundColor: "rgba(16,185,129,0.1)" },
  bannerErr: { color: theme.accent.danger, fontSize: 13 },
  bannerOk: { color: theme.accent.success, fontSize: 13, fontWeight: "600" },
  passwordWrap: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingBottom: 12,
  },
  passwordInput: {
    flex: 1,
    backgroundColor: theme.bg.elevated,
    color: theme.text.primary,
    borderRadius: theme.radius.button,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.border.default,
    fontFamily: theme.font.mono,
  },
  eyeBtn: { padding: 8, marginLeft: 4 },
});
