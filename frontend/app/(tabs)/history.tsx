import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ChevronRight, Share2, Trash2 } from "lucide-react-native";

import { theme } from "@/src/lib/theme";
import {
  BackupRecord,
  deleteBackup,
  getHistory,
  humanSize,
} from "@/src/lib/store";
import { deleteBackupFile, shareBackupFile } from "@/src/lib/backup";
import { confirmAction, notify } from "@/src/lib/dialog";

const EMPTY_IMG =
  "https://static.prod-images.emergentagent.com/jobs/92ca9a43-6873-4281-ba8a-69429fa13e6b/images/f121a739878254729f916b93de992b1e6e59ed9043241bd00782fe7c4ee92549.png";

export default function HistoryScreen() {
  const router = useRouter();
  const [items, setItems] = useState<BackupRecord[]>([]);

  const load = useCallback(async () => {
    setItems(await getHistory());
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const handleDelete = (rec: BackupRecord) => {
    confirmAction({
      title: "Delete backup?",
      message: `"${rec.name}" will be removed.`,
      confirmLabel: "Delete",
      destructive: true,
      onConfirm: async () => {
        await deleteBackupFile(rec.fileUri);
        await deleteBackup(rec.id);
        load();
      },
    });
  };

  const handleShare = async (rec: BackupRecord) => {
    const ok = await shareBackupFile(rec.fileUri);
    if (!ok) notify("Sharing not available", "Cannot share on this device.");
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <Text style={styles.title}>History</Text>
        <Text style={styles.sub}>{items.length} snapshot{items.length === 1 ? "" : "s"}</Text>
      </View>

      {items.length === 0 ? (
        <View style={styles.empty} testID="history-empty">
          <Image source={{ uri: EMPTY_IMG }} style={styles.emptyImg} resizeMode="contain" />
          <Text style={styles.emptyTitle}>No backups yet</Text>
          <Text style={styles.emptyBody}>
            Create your first snapshot to securely archive your data.
          </Text>
          <Pressable
            testID="empty-create-backup"
            style={({ pressed }) => [styles.cta, pressed && { opacity: 0.85 }]}
            onPress={() => router.push("/backup/new")}
          >
            <Text style={styles.ctaText}>Create New Backup</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
          data={items}
          keyExtractor={(b) => b.id}
          ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
          renderItem={({ item }) => (
            <View style={styles.card} testID={`backup-row-${item.id}`}>
              <Pressable
                onPress={() => router.push({ pathname: "/backup/[id]", params: { id: item.id } })}
                style={styles.cardMain}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>{item.name}</Text>
                  <Text style={styles.cardMeta}>
                    {new Date(item.createdAt).toLocaleString()} · {humanSize(item.sizeBytes)}
                  </Text>
                  <View style={styles.badgeRow}>
                    {item.categories.map((c) => (
                      <View key={c} style={styles.badge}>
                        <Text style={styles.badgeText}>{c}</Text>
                      </View>
                    ))}
                    <View style={[styles.badge, styles.badgeAccent]}>
                      <Text style={[styles.badgeText, { color: theme.text.primary }]}>
                        {item.format.toUpperCase()}
                      </Text>
                    </View>
                    {item.zipped ? (
                      <View style={[styles.badge, styles.badgeAccent]}>
                        <Text style={[styles.badgeText, { color: theme.text.primary }]}>ZIP</Text>
                      </View>
                    ) : null}
                  </View>
                </View>
                <ChevronRight size={18} color={theme.text.tertiary} />
              </Pressable>
              <View style={styles.actions}>
                <Pressable
                  testID={`share-${item.id}`}
                  style={({ pressed }) => [styles.actionBtn, pressed && { opacity: 0.7 }]}
                  onPress={() => handleShare(item)}
                >
                  <Share2 size={14} color={theme.text.primary} />
                  <Text style={styles.actionText}>Share</Text>
                </Pressable>
                <Pressable
                  testID={`delete-${item.id}`}
                  style={({ pressed }) => [styles.actionBtn, pressed && { opacity: 0.7 }]}
                  onPress={() => handleDelete(item)}
                >
                  <Trash2 size={14} color={theme.accent.danger} />
                  <Text style={[styles.actionText, { color: theme.accent.danger }]}>Delete</Text>
                </Pressable>
              </View>
            </View>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.bg.base },
  header: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 8 },
  title: { color: theme.text.primary, fontSize: 26, fontWeight: "800", letterSpacing: -0.5 },
  sub: { color: theme.text.tertiary, marginTop: 4, fontSize: 12, letterSpacing: 1, textTransform: "uppercase" },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32 },
  emptyImg: { width: 160, height: 160, marginBottom: 24 },
  emptyTitle: { color: theme.text.primary, fontSize: 18, fontWeight: "700" },
  emptyBody: { color: theme.text.secondary, fontSize: 13, textAlign: "center", marginTop: 8, lineHeight: 20 },
  cta: {
    marginTop: 24,
    backgroundColor: theme.accent.primary,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: theme.radius.button,
  },
  ctaText: { color: "#fff", fontWeight: "700", letterSpacing: 0.3 },
  card: {
    backgroundColor: theme.bg.surface,
    borderRadius: theme.radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.border.default,
    overflow: "hidden",
  },
  cardMain: { flexDirection: "row", alignItems: "center", padding: 14, gap: 12 },
  cardTitle: { color: theme.text.primary, fontWeight: "700", fontSize: 15 },
  cardMeta: { color: theme.text.secondary, fontSize: 12, marginTop: 4, fontFamily: theme.font.mono },
  badgeRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 10 },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: theme.bg.elevated,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.border.default,
  },
  badgeAccent: { backgroundColor: "rgba(37,99,235,0.18)", borderColor: "rgba(37,99,235,0.4)" },
  badgeText: { color: theme.text.secondary, fontSize: 10, textTransform: "uppercase", letterSpacing: 0.6, fontWeight: "600" },
  actions: { flexDirection: "row", borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.border.default },
  actionBtn: {
    flex: 1,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  actionText: { color: theme.text.primary, fontWeight: "600", fontSize: 12 },
});
