import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  Alert,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import QRCode from "react-native-qrcode-svg";
import {
  ChevronLeft,
  FileArchive,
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
  humanSize,
  saveNotes,
} from "@/src/lib/store";
import {
  deleteBackupFile,
  restoreNotesFromBackup,
  shareBackupFile,
} from "@/src/lib/backup";

const QR_IMG =
  "https://static.prod-images.emergentagent.com/jobs/92ca9a43-6873-4281-ba8a-69429fa13e6b/images/dc1aeca9b1980fcbf863992b211e4e7e873dce60d5afeb78a8db8f3003a8c954.png";

export default function BackupDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [rec, setRec] = useState<BackupRecord | null>(null);
  const [showQR, setShowQR] = useState(false);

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
    if (!ok) Alert.alert("Sharing unavailable", "Cannot share on this device.");
  };

  const restore = () => {
    if (!rec.categories.includes("notes")) {
      Alert.alert(
        "Restore",
        "This backup doesn't include notes. Use Share to move the archive to another device.",
      );
      return;
    }
    Alert.alert(
      "Restore notes from this backup?",
      "Existing notes with the same id will be overwritten.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Restore",
          onPress: async () => {
            const restored = await restoreNotesFromBackup(rec.fileUri);
            if (!restored) {
              Alert.alert(
                "Restore unsupported",
                "Notes can only be restored from JSON (non-zipped) backups created in this app.",
              );
              return;
            }
            const current = await getNotes();
            const map = new Map(current.map((n) => [n.id, n]));
            restored.forEach((n) => map.set(n.id, n));
            await saveNotes(Array.from(map.values()));
            Alert.alert("Restored", `${restored.length} notes merged.`);
          },
        },
      ],
    );
  };

  const remove = () => {
    Alert.alert("Delete backup?", `"${rec.name}" will be removed.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          await deleteBackupFile(rec.fileUri);
          await deleteBackup(rec.id);
          router.back();
        },
      },
    ]);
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
});
