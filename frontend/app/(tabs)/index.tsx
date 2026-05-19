import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
  ImageBackground,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  ChevronRight,
  ShieldCheck,
  Users,
  Image as ImageIcon,
  CalendarDays,
  NotebookPen,
  FolderTree,
  MessageSquare,
  Plus,
} from "lucide-react-native";

import { theme } from "@/src/lib/theme";
import {
  BackupRecord,
  Category,
  getHistory,
  getNotes,
  humanSize,
} from "@/src/lib/store";

const HERO_BG =
  "https://static.prod-images.emergentagent.com/jobs/92ca9a43-6873-4281-ba8a-69429fa13e6b/images/856675276d8a1543ec84477ab5f5307e815795cf01c9403990106e1273ca7abf.png";

type Tile = {
  key: Category;
  label: string;
  Icon: any;
  hint: string;
};

const TILES: Tile[] = [
  { key: "contacts", label: "Contacts", Icon: Users, hint: "Names · Phones · Emails" },
  { key: "photos", label: "Photos & Media", Icon: ImageIcon, hint: "Gallery index" },
  { key: "calendar", label: "Calendar", Icon: CalendarDays, hint: "Events ±12mo" },
  { key: "notes", label: "Notes", Icon: NotebookPen, hint: "In-app notes" },
  { key: "files", label: "Files", Icon: FolderTree, hint: "App storage" },
  { key: "sms", label: "SMS & Calls", Icon: MessageSquare, hint: "Available after Publish" },
];

export default function Dashboard() {
  const router = useRouter();
  const [history, setHistory] = useState<BackupRecord[]>([]);
  const [noteCount, setNoteCount] = useState(0);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      (async () => {
        const h = await getHistory();
        const n = await getNotes();
        if (!alive) return;
        setHistory(h);
        setNoteCount(n.length);
      })();
      return () => {
        alive = false;
      };
    }, []),
  );

  const last = history[0];
  const totalBytes = history.reduce((s, b) => s + b.sizeBytes, 0);
  const lastDate = last ? new Date(last.createdAt) : null;

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ImageBackground
        source={{ uri: HERO_BG }}
        style={styles.hero}
        imageStyle={styles.heroImg}
      >
        <View style={styles.header}>
          <View style={styles.brand}>
            <View style={styles.brandIcon}>
              <ShieldCheck size={18} color={theme.text.primary} strokeWidth={2.2} />
            </View>
            <View>
              <Text style={styles.brandTitle}>Super Backup</Text>
              <Text style={styles.brandSub}>Local · Encrypted at rest</Text>
            </View>
          </View>
        </View>
      </ImageBackground>

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.overline}>Vault Status</Text>

        <View style={styles.statusCard} testID="status-card">
          <View style={styles.statusRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.statusLabel}>Last backup</Text>
              <Text style={styles.statusValue} testID="last-backup-time">
                {lastDate
                  ? lastDate.toLocaleString(undefined, {
                      year: "numeric",
                      month: "short",
                      day: "2-digit",
                      hour: "2-digit",
                      minute: "2-digit",
                    })
                  : "No backups yet"}
              </Text>
            </View>
            <View style={styles.divider} />
            <View style={{ flex: 1 }}>
              <Text style={styles.statusLabel}>Snapshots</Text>
              <Text style={styles.statusValue} testID="snapshot-count">
                {String(history.length).padStart(2, "0")}
              </Text>
            </View>
            <View style={styles.divider} />
            <View style={{ flex: 1 }}>
              <Text style={styles.statusLabel}>Storage</Text>
              <Text style={styles.statusValue} testID="storage-used">
                {humanSize(totalBytes)}
              </Text>
            </View>
          </View>
        </View>

        <Pressable
          testID="cta-create-backup"
          onPress={() => router.push("/backup/new")}
          style={({ pressed }) => [
            styles.primaryCta,
            pressed && { transform: [{ scale: 0.98 }] },
          ]}
        >
          <Plus size={18} color="#fff" strokeWidth={2.4} />
          <Text style={styles.primaryCtaText}>Create New Backup</Text>
        </Pressable>

        <View style={styles.sectionHeader}>
          <Text style={styles.overline}>Categories</Text>
          <Text style={styles.sectionHint}>Tap to back up just this</Text>
        </View>

        <View style={styles.grid}>
          {TILES.map((t) => (
            <Pressable
              key={t.key}
              testID={`tile-${t.key}`}
              onPress={() =>
                router.push({ pathname: "/backup/new", params: { only: t.key } })
              }
              style={({ pressed }) => [
                styles.tile,
                pressed && { transform: [{ scale: 0.98 }] },
              ]}
            >
              <View style={styles.tileIcon}>
                <t.Icon size={20} color={theme.text.primary} strokeWidth={2} />
              </View>
              <Text style={styles.tileLabel}>{t.label}</Text>
              <Text style={styles.tileHint}>
                {t.key === "notes" ? `${noteCount} saved` : t.hint}
              </Text>
              <View style={styles.tileGo}>
                <ChevronRight size={14} color={theme.text.tertiary} />
              </View>
            </Pressable>
          ))}
        </View>

        {last ? (
          <View style={styles.lastCard} testID="last-backup-card">
            <Text style={styles.overline}>Most recent</Text>
            <Text style={styles.lastTitle}>{last.name}</Text>
            <Text style={styles.lastMeta}>
              {humanSize(last.sizeBytes)} · {last.format.toUpperCase()} ·{" "}
              {last.zipped ? "ZIP" : "Single file"}
            </Text>
            <Pressable
              testID="open-last-backup"
              onPress={() => router.push({ pathname: "/backup/[id]", params: { id: last.id } })}
              style={({ pressed }) => [styles.lastBtn, pressed && { opacity: 0.7 }]}
            >
              <Text style={styles.lastBtnText}>Open backup</Text>
              <ChevronRight size={16} color={theme.text.primary} />
            </Pressable>
          </View>
        ) : null}

        <View style={{ height: 24 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.bg.base },
  hero: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 16 },
  heroImg: { opacity: 0.18 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  brand: { flexDirection: "row", alignItems: "center", gap: 12 },
  brandIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: theme.bg.elevated,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.border.default,
    alignItems: "center",
    justifyContent: "center",
  },
  brandTitle: { color: theme.text.primary, fontSize: 18, fontWeight: "700", letterSpacing: -0.3 },
  brandSub: { color: theme.text.tertiary, fontSize: 11, letterSpacing: 1.5, textTransform: "uppercase", marginTop: 2 },
  scroll: { padding: 20, paddingTop: 8 },
  overline: {
    color: theme.text.tertiary,
    fontSize: 11,
    letterSpacing: 2,
    textTransform: "uppercase",
    fontWeight: "700",
    marginBottom: 10,
  },
  statusCard: {
    backgroundColor: theme.bg.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.border.default,
    borderRadius: theme.radius.card,
    padding: 16,
    marginBottom: 16,
  },
  statusRow: { flexDirection: "row", alignItems: "center" },
  statusLabel: { color: theme.text.tertiary, fontSize: 10, letterSpacing: 1.4, textTransform: "uppercase", fontWeight: "600" },
  statusValue: { color: theme.text.primary, fontSize: 13, marginTop: 6, fontFamily: theme.font.mono, fontVariant: ["tabular-nums"] },
  divider: { width: StyleSheet.hairlineWidth, height: 28, backgroundColor: theme.border.default, marginHorizontal: 10 },
  primaryCta: {
    backgroundColor: theme.accent.primary,
    borderRadius: theme.radius.button,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginBottom: 20,
  },
  primaryCtaText: { color: "#fff", fontWeight: "700", letterSpacing: 0.3, fontSize: 15 },
  sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", marginTop: 4 },
  sectionHint: { color: theme.text.tertiary, fontSize: 11 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 4 },
  tile: {
    width: "48%",
    backgroundColor: theme.bg.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.border.default,
    borderRadius: theme.radius.card,
    padding: 14,
    minHeight: 110,
  },
  tileIcon: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: theme.bg.elevated,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  tileLabel: { color: theme.text.primary, fontWeight: "700", fontSize: 14 },
  tileHint: { color: theme.text.tertiary, fontSize: 11, marginTop: 4 },
  tileGo: { position: "absolute", top: 14, right: 14 },
  lastCard: {
    marginTop: 20,
    backgroundColor: theme.bg.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.border.default,
    borderRadius: theme.radius.card,
    padding: 16,
  },
  lastTitle: { color: theme.text.primary, fontWeight: "700", fontSize: 16 },
  lastMeta: { color: theme.text.secondary, fontSize: 12, marginTop: 4, fontFamily: theme.font.mono },
  lastBtn: {
    marginTop: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: theme.bg.elevated,
    borderRadius: theme.radius.button,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  lastBtnText: { color: theme.text.primary, fontWeight: "600", fontSize: 13 },
});
