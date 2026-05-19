import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";import {
  Linking,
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
  Bell,
  Cloud,
  FileCode2,
  HardDrive,
  Info,
  Lock,
  ShieldCheck,
  Trash2,
  Wifi,
} from "lucide-react-native";

import { theme } from "@/src/lib/theme";
import {
  BackupFormat,
  defaultSettings,
  getHistory,
  getSettings,
  humanSize,
  saveSettings,
  Settings,
} from "@/src/lib/store";
import { BACKUP_DIR, deleteBackupFile } from "@/src/lib/backup";
import { testConnection } from "@/src/lib/webdav";
import { confirmAction, notify } from "@/src/lib/dialog";
import * as FileSystem from "expo-file-system/legacy";

const FORMATS: BackupFormat[] = ["json", "csv", "txt"];

export default function SettingsScreen() {
  const [settings, setSettings] = useState<Settings>(defaultSettings);
  const [storageBytes, setStorageBytes] = useState(0);

  const refresh = useCallback(async () => {
    setSettings(await getSettings());
    const list = await getHistory();
    setStorageBytes(list.reduce((s, b) => s + b.sizeBytes, 0));
  }, []);

  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));

  const update = async (patch: Partial<Settings>) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    await saveSettings(next);
  };

  const updateWebdav = async (patch: Partial<Settings["webdav"]>) => {
    const nextW = { ...settings.webdav, ...patch };
    const next = { ...settings, webdav: nextW };
    setSettings(next);
    await saveSettings(next);
  };

  const [testing, setTesting] = useState(false);
  const testWebdav = async () => {
    setTesting(true);
    const res = await testConnection(settings.webdav);
    setTesting(false);
    if (res.ok) notify("Connection OK", "Your WebDAV server is reachable.");
    else notify("Connection failed", res.message ?? "Unknown error");
  };

  const clearAll = () => {
    confirmAction({
      title: "Delete all backups?",
      message:
        "This permanently removes every backup file on this device. The action cannot be undone.",
      confirmLabel: "Delete all",
      destructive: true,
      onConfirm: async () => {
        const list = await getHistory();
        for (const b of list) await deleteBackupFile(b.fileUri);
        try {
          await FileSystem.deleteAsync(BACKUP_DIR, { idempotent: true });
        } catch {}
        const { storage } = await import("@/src/utils/storage");
        await storage.removeItem("sb.history.v1");
        refresh();
        notify("Cleared", "All backups have been deleted.");
      },
    });
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
        <Text style={styles.title}>Settings</Text>
        <Text style={styles.sub}>Preferences & vault control</Text>

        <Text style={styles.overline}>Defaults</Text>
        <View style={styles.card}>
          <View style={styles.row}>
            <View style={styles.rowIcon}>
              <FileCode2 size={18} color={theme.text.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel}>Default export format</Text>
              <Text style={styles.rowHint}>Used in the New Backup screen</Text>
            </View>
          </View>
          <View style={styles.segment}>
            {FORMATS.map((f) => {
              const active = settings.defaultFormat === f;
              return (
                <Pressable
                  key={f}
                  testID={`settings-format-${f}`}
                  onPress={() => update({ defaultFormat: f })}
                  style={[styles.segmentItem, active && styles.segmentActive]}
                >
                  <Text style={[styles.segmentText, active && { color: theme.text.primary }]}>
                    {f.toUpperCase()}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={[styles.row, { marginTop: 14 }]}>
            <View style={styles.rowIcon}>
              <Lock size={18} color={theme.text.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel}>Compress to ZIP by default</Text>
              <Text style={styles.rowHint}>Smaller files · keeps categories separate</Text>
            </View>
            <Switch
              testID="settings-default-zip"
              value={settings.defaultZip}
              onValueChange={(v) => update({ defaultZip: v })}
              trackColor={{ false: "#2A2D35", true: theme.accent.primary }}
              thumbColor="#fff"
            />
          </View>

          <View style={[styles.row, { marginTop: 6 }]}>
            <View style={styles.rowIcon}>
              <Bell size={18} color={theme.text.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel}>Auto-backup reminder</Text>
              <Text style={styles.rowHint}>Reminds you weekly to back up</Text>
            </View>
            <Switch
              testID="settings-auto-backup"
              value={settings.autoBackup}
              onValueChange={(v) => update({ autoBackup: v })}
              trackColor={{ false: "#2A2D35", true: theme.accent.primary }}
              thumbColor="#fff"
            />
          </View>
        </View>

        <Text style={styles.overline}>Storage</Text>
        <View style={styles.card}>
          <View style={styles.row}>
            <View style={styles.rowIcon}>
              <HardDrive size={18} color={theme.text.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel}>Used by backups</Text>
              <Text style={styles.rowHint} numberOfLines={1}>
                {BACKUP_DIR.startsWith("web://")
                  ? "In-browser storage (preview)"
                  : BACKUP_DIR}
              </Text>
            </View>
            <Text style={styles.dataValue} testID="settings-storage-used">{humanSize(storageBytes)}</Text>
          </View>
          <Pressable
            testID="clear-all-backups"
            style={({ pressed }) => [styles.danger, pressed && { opacity: 0.8 }]}
            onPress={clearAll}
          >
            <Trash2 size={16} color={theme.accent.danger} />
            <Text style={styles.dangerText}>Delete all backups</Text>
          </Pressable>
        </View>

        <Text style={styles.overline}>Cloud (WebDAV)</Text>
        <View style={styles.card}>
          <View style={styles.row}>
            <View style={styles.rowIcon}>
              <Cloud size={18} color={theme.text.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel}>Enable WebDAV upload</Text>
              <Text style={styles.rowHint}>Per-backup opt-in · Local stays canonical</Text>
            </View>
            <Switch
              testID="webdav-enabled"
              value={settings.webdav.enabled}
              onValueChange={(v) => updateWebdav({ enabled: v })}
              trackColor={{ false: "#2A2D35", true: theme.accent.primary }}
              thumbColor="#fff"
            />
          </View>
          <TextInput
            testID="webdav-url"
            value={settings.webdav.baseUrl}
            onChangeText={(v) => updateWebdav({ baseUrl: v })}
            placeholder="https://cloud.example.com/remote.php/dav/files/USER"
            placeholderTextColor={theme.text.tertiary}
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.cloudInput}
          />
          <TextInput
            testID="webdav-username"
            value={settings.webdav.username}
            onChangeText={(v) => updateWebdav({ username: v })}
            placeholder="Username"
            placeholderTextColor={theme.text.tertiary}
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.cloudInput}
          />
          <TextInput
            testID="webdav-password"
            value={settings.webdav.password}
            onChangeText={(v) => updateWebdav({ password: v })}
            placeholder="App password"
            placeholderTextColor={theme.text.tertiary}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.cloudInput}
          />
          <TextInput
            testID="webdav-folder"
            value={settings.webdav.folder}
            onChangeText={(v) => updateWebdav({ folder: v })}
            placeholder="Folder (e.g. SuperBackup)"
            placeholderTextColor={theme.text.tertiary}
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.cloudInput}
          />
          <Pressable
            testID="webdav-test"
            onPress={testWebdav}
            disabled={
              testing ||
              !settings.webdav.enabled ||
              !settings.webdav.baseUrl ||
              !settings.webdav.username
            }
            style={({ pressed }) => [
              styles.testBtn,
              (testing ||
                !settings.webdav.enabled ||
                !settings.webdav.baseUrl ||
                !settings.webdav.username) && { opacity: 0.5 },
              pressed && { opacity: 0.8 },
            ]}
          >
            <Wifi size={14} color={theme.text.primary} />
            <Text style={styles.testText}>{testing ? "Testing..." : "Test connection"}</Text>
          </Pressable>
        </View>

        <Text style={styles.overline}>About</Text>
        <View style={styles.card}>
          <View style={styles.row}>
            <View style={styles.rowIcon}>
              <ShieldCheck size={18} color={theme.text.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel}>Super Backup v1.0</Text>
              <Text style={styles.rowHint}>Local-first · No cloud · No tracking</Text>
            </View>
          </View>
          <Pressable
            testID="open-docs"
            style={({ pressed }) => [styles.linkRow, pressed && { opacity: 0.7 }]}
            onPress={() => Linking.openURL("https://expo.dev")}
          >
            <Info size={16} color={theme.text.secondary} />
            <Text style={styles.linkText}>Docs & support</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.bg.base },
  title: { color: theme.text.primary, fontSize: 26, fontWeight: "800", letterSpacing: -0.5 },
  sub: { color: theme.text.tertiary, marginTop: 4, fontSize: 12, letterSpacing: 1, textTransform: "uppercase" },
  overline: {
    color: theme.text.tertiary,
    fontSize: 11,
    letterSpacing: 2,
    textTransform: "uppercase",
    fontWeight: "700",
    marginTop: 24,
    marginBottom: 10,
  },
  card: {
    backgroundColor: theme.bg.surface,
    borderRadius: theme.radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.border.default,
    padding: 14,
  },
  row: { flexDirection: "row", alignItems: "center", paddingVertical: 6, gap: 12 },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: theme.bg.elevated,
    alignItems: "center",
    justifyContent: "center",
  },
  rowLabel: { color: theme.text.primary, fontWeight: "600", fontSize: 14 },
  rowHint: { color: theme.text.tertiary, fontSize: 11, marginTop: 2 },
  dataValue: { color: theme.text.primary, fontFamily: theme.font.mono, fontSize: 13 },
  segment: {
    flexDirection: "row",
    backgroundColor: theme.bg.elevated,
    borderRadius: 8,
    padding: 4,
    marginTop: 12,
  },
  segmentItem: { flex: 1, paddingVertical: 8, alignItems: "center", borderRadius: 6 },
  segmentActive: { backgroundColor: theme.accent.primary },
  segmentText: { color: theme.text.secondary, fontWeight: "700", fontSize: 12, letterSpacing: 0.8 },
  danger: {
    marginTop: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(239,68,68,0.4)",
    backgroundColor: "rgba(239,68,68,0.08)",
  },
  dangerText: { color: theme.accent.danger, fontWeight: "700", letterSpacing: 0.3 },
  linkRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 10, paddingHorizontal: 6 },
  linkText: { color: theme.text.secondary, fontSize: 13 },
  cloudInput: {
    marginTop: 10,
    backgroundColor: theme.bg.elevated,
    color: theme.text.primary,
    borderRadius: theme.radius.button,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.border.default,
    fontFamily: theme.font.mono,
  },
  testBtn: {
    marginTop: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 11,
    borderRadius: 8,
    backgroundColor: theme.bg.elevated,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.border.default,
  },
  testText: { color: theme.text.primary, fontWeight: "600", fontSize: 13 },
});
