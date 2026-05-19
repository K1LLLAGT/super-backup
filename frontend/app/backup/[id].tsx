import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import QRCode from "react-native-qrcode-svg";
import {
  ChevronLeft,
  Cloud,
  CloudUpload,
  FileArchive,
  Lock,
  QrCode,
  RotateCw,
  Share2,
  Trash2,
  X,
} from "lucide-react-native";

import { theme } from "@/src/lib/theme";
import {
  BackupRecord,
  deleteBackup,
  getBackup,
  getNotes,
  getSettings,
  humanSize,
  saveNotes,
  updateBackup,
} from "@/src/lib/store";
import {
  deleteBackupCloud,
  deleteBackupFile,
  restoreNotesFromBackup,
  shareBackupFile,
  uploadBackupToCloud,
} from "@/src/lib/backup";
import { confirmAction, notify } from "@/src/lib/dialog";

const QR_IMG =
  "https://static.prod-images.emergentagent.com/jobs/92ca9a43-6873-4281-ba8a-69429fa13e6b/images/dc1aeca9b1980fcbf863992b211e4e7e873dce60d5afeb78a8db8f3003a8c954.png";

export default function BackupDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [rec, setRec] = useState<BackupRecord | null>(null);
  const [showQR, setShowQR] = useState(false);
  const [showRestore, setShowRestore] = useState(false);
  const [restorePassword, setRestorePassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (id) getBackup(id).then(setRec);
  }, [id]);

  if (!rec) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <View style={styles.empty}>
          <Text style={styles.emptyText}>Backup not found.</Text>
          <Pressable onPress={() => router.back()} style={styles.backBtn}>
            <Text style={styles.backText}>Go back</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const share = async () => {
    const ok = await shareBackupFile(rec.fileUri);
    if (!ok) notify("Sharing unavailable", "Cannot share on this device.");
  };

  const restore = () => {
    if (!rec.categories.includes("notes")) {
      notify(
        "Restore",
        "This backup doesn't include notes. Use Share to move the archive to another device.",
      );
      return;
    }
    if (rec.encrypted) {
      setRestorePassword("");
      setShowRestore(true);
      return;
    }
    confirmAction({
      title: "Restore notes from this backup?",
      message: "Existing notes with the same id will be overwritten.",
      confirmLabel: "Restore",
      onConfirm: () => doRestore(),
    });
  };

  const doRestore = async (password?: string) => {
    setBusy(true);
    try {
      const restored = await restoreNotesFromBackup(rec.fileUri, password);
      if (!restored) {
        notify(
          rec.encrypted ? "Incorrect password" : "Restore unsupported",
          rec.encrypted
            ? "Could not decrypt the backup. Please check the password."
            : "Notes were not found inside this backup.",
        );
        return;
      }
      const current = await getNotes();
      const map = new Map(current.map((n) => [n.id, n]));
      restored.forEach((n) => map.set(n.id, n));
      await saveNotes(Array.from(map.values()));
      setShowRestore(false);
      setRestorePassword("");
      notify("Restored", `${restored.length} notes merged.`);
    } finally {
      setBusy(false);
    }
  };

  const remove = () => {
    confirmAction({
      title: "Delete backup?",
      message: `"${rec.name}" will be removed${rec.cloud ? " (cloud copy will be deleted too)" : ""}.`,
      confirmLabel: "Delete",
      destructive: true,
      onConfirm: async () => {
        if (rec.cloud) {
          try {
            const s = await getSettings();
            await deleteBackupCloud(rec, s.webdav);
          } catch {}
        }
        await deleteBackupFile(rec.fileUri);
        await deleteBackup(rec.id);
        router.back();
      },
    });
  };

  const uploadNow = async () => {
    setBusy(true);
    try {
      const s = await getSettings();
      if (!s.webdav.enabled || !s.webdav.baseUrl || !s.webdav.username) {
        notify("WebDAV not configured", "Add server details in Settings → Cloud.");
        return;
      }
      const updated = await uploadBackupToCloud(rec, s.webdav);
      await updateBackup(updated);
      setRec(updated);
      notify("Uploaded", `Sent to ${updated.cloud?.href}`);
    } catch (e: any) {
      notify("Upload failed", e?.message ?? "Network error");
    } finally {
      setBusy(false);
    }
  };

  const qrPayload = JSON.stringify({
    app: "SuperBackup",
    v: 1,
    id: rec.id,
    name: rec.name,
    createdAt: rec.createdAt,
    sizeBytes: rec.sizeBytes,
    format: rec.format,
    zipped: rec.zipped,
    categories: rec.categories,
    counts: rec.counts,
  });

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <Pressable testID="back-detail" onPress={() => router.back()} hitSlop={12} style={styles.back}>
          <ChevronLeft size={22} color={theme.text.primary} />
        </Pressable>
        <Text style={styles.title} numberOfLines={1}>{rec.name}</Text>
        <View style={{ width: 32 }} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
        <View style={styles.heroCard}>
          <View style={styles.heroIcon}>
            <FileArchive size={22} color={theme.text.primary} />
          </View>
          <Text style={styles.heroName}>{rec.name}</Text>
          <Text style={styles.heroMeta}>
            {new Date(rec.createdAt).toLocaleString()}
          </Text>
          <View style={styles.heroStats}>
            <Stat label="Size" value={humanSize(rec.sizeBytes)} />
            <Stat label="Format" value={rec.format.toUpperCase()} />
            <Stat label="Type" value={rec.zipped ? "ZIP" : "Single"} />
          </View>
          <View style={styles.heroBadges}>
            {rec.encrypted ? (
              <View style={[styles.heroBadge, styles.heroBadgeEncrypted]} testID="badge-encrypted">
                <Lock size={11} color={theme.text.primary} />
                <Text style={styles.heroBadgeText}>AES-256</Text>
              </View>
            ) : null}
            {rec.cloud ? (
              <View style={[styles.heroBadge, styles.heroBadgeCloud]} testID="badge-cloud">
                <Cloud size={11} color={theme.text.primary} />
                <Text style={styles.heroBadgeText}>{rec.cloud.provider}</Text>
              </View>
            ) : null}
          </View>
        </View>

        <Text style={styles.overline}>Contents</Text>
        <View style={styles.card}>
          {rec.categories.map((c, i) => (
            <View
              key={c}
              style={[
                styles.contentRow,
                i !== rec.categories.length - 1 && styles.contentDivider,
              ]}
            >
              <Text style={styles.contentLabel}>{c}</Text>
              <Text style={styles.contentCount}>
                {rec.counts[c] ?? 0} items
              </Text>
            </View>
          ))}
        </View>

        <Text style={styles.overline}>Actions</Text>
        <View style={styles.actionGrid}>
          <ActionBtn
            testID="action-share"
            label="Share"
            Icon={Share2}
            onPress={share}
          />
          <ActionBtn
            testID="action-qr"
            label="QR Code"
            Icon={QrCode}
            onPress={() => setShowQR(true)}
          />
          <ActionBtn
            testID="action-cloud"
            label={rec.cloud ? "Re-upload" : "Upload"}
            Icon={CloudUpload}
            onPress={uploadNow}
          />
          <ActionBtn
            testID="action-restore"
            label="Restore"
            Icon={RotateCw}
            onPress={restore}
          />
          <ActionBtn
            testID="action-delete"
            label="Delete"
            Icon={Trash2}
            danger
            onPress={remove}
          />
        </View>

        <Text style={styles.pathLabel}>File path</Text>
        <Text style={styles.pathValue} selectable testID="file-path">
          {rec.fileUri}
        </Text>
      </ScrollView>

      <Modal visible={showQR} animationType="fade" transparent onRequestClose={() => setShowQR(false)}>
        <View style={styles.qrRoot}>
          <View style={styles.qrCard}>
            <View style={styles.qrHeader}>
              <Text style={styles.qrTitle}>Share via QR</Text>
              <Pressable testID="close-qr" onPress={() => setShowQR(false)} hitSlop={12}>
                <X size={20} color={theme.text.primary} />
              </Pressable>
            </View>
            <Image source={{ uri: QR_IMG }} style={styles.qrIllus} resizeMode="contain" />
            <View style={styles.qrBox} testID="qr-code">
              <QRCode value={qrPayload} size={210} backgroundColor="#fff" color="#000" />
            </View>
            <Text style={styles.qrHint}>
              Scan from another phone to view backup metadata. To transfer the file itself, use{" "}
              <Text style={{ color: theme.text.primary, fontWeight: "700" }}>Share</Text>.
            </Text>
            <Pressable
              testID="qr-share-file"
              onPress={share}
              style={({ pressed }) => [styles.qrShareBtn, pressed && { opacity: 0.8 }]}
            >
              <Share2 size={16} color="#fff" />
              <Text style={styles.qrShareText}>Share file</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
      <Modal visible={showRestore} animationType="slide" transparent onRequestClose={() => setShowRestore(false)}>
        <KeyboardAvoidingView
          style={styles.qrRoot}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View style={styles.qrCard}>
            <View style={styles.qrHeader}>
              <Text style={styles.qrTitle}>Decrypt backup</Text>
              <Pressable testID="close-restore" onPress={() => setShowRestore(false)} hitSlop={12}>
                <X size={20} color={theme.text.primary} />
              </Pressable>
            </View>
            <Text style={styles.restoreBody}>
              This backup is encrypted with AES-256. Enter the password used during creation
              to restore the notes contained inside.
            </Text>
            <TextInput
              testID="restore-password"
              value={restorePassword}
              onChangeText={setRestorePassword}
              placeholder="Password"
              placeholderTextColor={theme.text.tertiary}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              style={styles.restoreInput}
            />
            <Pressable
              testID="restore-confirm"
              onPress={() => doRestore(restorePassword)}
              disabled={busy || !restorePassword}
              style={({ pressed }) => [
                styles.qrShareBtn,
                (busy || !restorePassword) && { opacity: 0.5 },
                pressed && { transform: [{ scale: 0.97 }] },
              ]}
            >
              <RotateCw size={16} color="#fff" />
              <Text style={styles.qrShareText}>{busy ? "Decrypting..." : "Decrypt & restore"}</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={statStyles.box}>
      <Text style={statStyles.label}>{label}</Text>
      <Text style={statStyles.value}>{value}</Text>
    </View>
  );
}

function ActionBtn({
  label,
  Icon,
  onPress,
  danger,
  testID,
}: {
  label: string;
  Icon: any;
  onPress: () => void;
  danger?: boolean;
  testID?: string;
}) {
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      style={({ pressed }) => [
        styles.actionBtn,
        pressed && { transform: [{ scale: 0.97 }] },
        danger && { borderColor: "rgba(239,68,68,0.4)", backgroundColor: "rgba(239,68,68,0.08)" },
      ]}
    >
      <Icon size={18} color={danger ? theme.accent.danger : theme.text.primary} />
      <Text style={[styles.actionLabel, danger && { color: theme.accent.danger }]}>{label}</Text>
    </Pressable>
  );
}

const statStyles = StyleSheet.create({
  box: { flex: 1, alignItems: "center" },
  label: { color: theme.text.tertiary, fontSize: 10, letterSpacing: 1.4, textTransform: "uppercase", fontWeight: "700" },
  value: { color: theme.text.primary, marginTop: 6, fontFamily: theme.font.mono, fontSize: 13 },
});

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
  title: { color: theme.text.primary, fontWeight: "700", fontSize: 16, flex: 1, textAlign: "center" },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", gap: 14 },
  emptyText: { color: theme.text.secondary },
  backBtn: { paddingHorizontal: 16, paddingVertical: 10, backgroundColor: theme.bg.surface, borderRadius: 8 },
  backText: { color: theme.text.primary, fontWeight: "600" },
  heroCard: {
    backgroundColor: theme.bg.surface,
    borderRadius: theme.radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.border.default,
    padding: 18,
    alignItems: "center",
  },
  heroIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: theme.bg.elevated,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  heroName: { color: theme.text.primary, fontSize: 18, fontWeight: "800" },
  heroMeta: { color: theme.text.tertiary, fontSize: 12, marginTop: 4, fontFamily: theme.font.mono },
  heroStats: { flexDirection: "row", marginTop: 16, width: "100%" },
  overline: {
    color: theme.text.tertiary,
    fontSize: 11,
    letterSpacing: 2,
    textTransform: "uppercase",
    fontWeight: "700",
    marginTop: 20,
    marginBottom: 10,
  },
  card: {
    backgroundColor: theme.bg.surface,
    borderRadius: theme.radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.border.default,
    overflow: "hidden",
  },
  contentRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  contentDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.border.default },
  contentLabel: { color: theme.text.primary, fontWeight: "600", fontSize: 14, textTransform: "capitalize" },
  contentCount: { color: theme.text.secondary, fontFamily: theme.font.mono, fontSize: 13 },
  actionGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  actionBtn: {
    flexBasis: "48%",
    flexGrow: 1,
    backgroundColor: theme.bg.surface,
    borderRadius: theme.radius.button,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.border.default,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  actionLabel: { color: theme.text.primary, fontWeight: "600", fontSize: 13 },
  pathLabel: { color: theme.text.tertiary, fontSize: 10, letterSpacing: 1.4, textTransform: "uppercase", fontWeight: "700", marginTop: 22, marginBottom: 6 },
  pathValue: { color: theme.text.secondary, fontFamily: theme.font.mono, fontSize: 11, lineHeight: 16 },
  qrRoot: { flex: 1, backgroundColor: theme.bg.modalOverlay, alignItems: "center", justifyContent: "center", padding: 24 },
  qrCard: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: theme.bg.surface,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.border.default,
    padding: 20,
    alignItems: "center",
  },
  qrHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", width: "100%" },
  qrTitle: { color: theme.text.primary, fontWeight: "700", fontSize: 16 },
  qrIllus: { width: 140, height: 80, marginVertical: 8 },
  qrBox: { padding: 12, backgroundColor: "#fff", borderRadius: 12, marginTop: 4 },
  qrHint: { color: theme.text.secondary, fontSize: 12, marginTop: 14, textAlign: "center", lineHeight: 18 },
  qrShareBtn: {
    marginTop: 16,
    backgroundColor: theme.accent.primary,
    paddingVertical: 11,
    paddingHorizontal: 22,
    borderRadius: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  qrShareText: { color: "#fff", fontWeight: "700" },
  heroBadges: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 12,
    justifyContent: "center",
  },
  heroBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  heroBadgeEncrypted: {
    backgroundColor: "rgba(245,158,11,0.15)",
    borderColor: "rgba(245,158,11,0.5)",
  },
  heroBadgeCloud: {
    backgroundColor: "rgba(37,99,235,0.18)",
    borderColor: "rgba(37,99,235,0.5)",
  },
  heroBadgeText: {
    color: theme.text.primary,
    fontSize: 10,
    letterSpacing: 0.6,
    textTransform: "uppercase",
    fontWeight: "700",
  },
  restoreBody: {
    color: theme.text.secondary,
    fontSize: 13,
    marginTop: 12,
    marginBottom: 14,
    lineHeight: 19,
  },
  restoreInput: {
    width: "100%",
    backgroundColor: theme.bg.elevated,
    color: theme.text.primary,
    borderRadius: theme.radius.button,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.border.default,
    fontFamily: theme.font.mono,
  },
});
