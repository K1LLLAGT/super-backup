import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import {
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Plus, Trash2, X } from "lucide-react-native";

import { theme } from "@/src/lib/theme";
import { deleteNote, getNotes, Note, uid, upsertNote } from "@/src/lib/store";
import { confirmAction } from "@/src/lib/dialog";

export default function NotesScreen() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [editing, setEditing] = useState<Note | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");

  const load = useCallback(async () => setNotes(await getNotes()), []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const startNew = () => {
    setEditing({ id: uid(), title: "", body: "", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
    setTitle("");
    setBody("");
  };

  const startEdit = (n: Note) => {
    setEditing(n);
    setTitle(n.title);
    setBody(n.body);
  };

  const save = async () => {
    if (!editing) return;
    if (!title.trim() && !body.trim()) {
      setEditing(null);
      return;
    }
    const updated: Note = {
      ...editing,
      title: title.trim() || "Untitled",
      body: body.trim(),
      updatedAt: new Date().toISOString(),
    };
    await upsertNote(updated);
    setEditing(null);
    load();
  };

  const remove = (n: Note) => {
    confirmAction({
      title: "Delete note?",
      message: n.title,
      confirmLabel: "Delete",
      destructive: true,
      onConfirm: async () => {
        await deleteNote(n.id);
        load();
      },
    });
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Notes</Text>
          <Text style={styles.sub}>{notes.length} saved</Text>
        </View>
        <Pressable
          testID="add-note-fab"
          onPress={startNew}
          style={({ pressed }) => [styles.fab, pressed && { transform: [{ scale: 0.96 }] }]}
        >
          <Plus size={20} color="#fff" strokeWidth={2.4} />
        </Pressable>
      </View>

      {notes.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>No notes yet</Text>
          <Text style={styles.emptyBody}>
            Capture thoughts here. They'll be included in every backup.
          </Text>
        </View>
      ) : (
        <FlatList
          contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
          data={notes}
          keyExtractor={(n) => n.id}
          ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
          renderItem={({ item }) => (
            <Pressable
              testID={`note-${item.id}`}
              onPress={() => startEdit(item)}
              style={({ pressed }) => [styles.noteCard, pressed && { opacity: 0.85 }]}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.noteTitle}>{item.title}</Text>
                {item.body ? (
                  <Text style={styles.noteBody} numberOfLines={2}>
                    {item.body}
                  </Text>
                ) : null}
                <Text style={styles.noteMeta}>
                  {new Date(item.updatedAt).toLocaleString()}
                </Text>
              </View>
              <Pressable
                testID={`note-delete-${item.id}`}
                hitSlop={10}
                onPress={() => remove(item)}
                style={styles.noteDel}
              >
                <Trash2 size={16} color={theme.accent.danger} />
              </Pressable>
            </Pressable>
          )}
        />
      )}

      <Modal visible={!!editing} animationType="slide" transparent onRequestClose={() => setEditing(null)}>
        <KeyboardAvoidingView
          style={styles.modalRoot}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Edit Note</Text>
              <Pressable onPress={() => setEditing(null)} testID="close-note-modal">
                <X size={20} color={theme.text.primary} />
              </Pressable>
            </View>
            <TextInput
              testID="note-title-input"
              value={title}
              onChangeText={setTitle}
              placeholder="Title"
              placeholderTextColor={theme.text.tertiary}
              style={styles.input}
            />
            <TextInput
              testID="note-body-input"
              value={body}
              onChangeText={setBody}
              placeholder="Write something..."
              placeholderTextColor={theme.text.tertiary}
              style={[styles.input, styles.bodyInput]}
              multiline
              textAlignVertical="top"
            />
            <Pressable testID="save-note" onPress={save} style={styles.saveBtn}>
              <Text style={styles.saveText}>Save Note</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.bg.base },
  header: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: { color: theme.text.primary, fontSize: 26, fontWeight: "800", letterSpacing: -0.5 },
  sub: { color: theme.text.tertiary, marginTop: 4, fontSize: 12, letterSpacing: 1, textTransform: "uppercase" },
  fab: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: theme.accent.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 32 },
  emptyTitle: { color: theme.text.primary, fontWeight: "700", fontSize: 18 },
  emptyBody: { color: theme.text.secondary, fontSize: 13, textAlign: "center", marginTop: 8, lineHeight: 20 },
  noteCard: {
    backgroundColor: theme.bg.surface,
    borderRadius: theme.radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.border.default,
    padding: 14,
    flexDirection: "row",
    alignItems: "flex-start",
  },
  noteTitle: { color: theme.text.primary, fontWeight: "700", fontSize: 15 },
  noteBody: { color: theme.text.secondary, fontSize: 13, marginTop: 4, lineHeight: 18 },
  noteMeta: { color: theme.text.tertiary, fontSize: 11, marginTop: 8, fontFamily: theme.font.mono },
  noteDel: { padding: 6, marginLeft: 8 },
  modalRoot: { flex: 1, justifyContent: "flex-end", backgroundColor: theme.bg.modalOverlay },
  modalCard: {
    backgroundColor: theme.bg.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 32,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: theme.border.default,
  },
  modalHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 16 },
  modalTitle: { color: theme.text.primary, fontWeight: "700", fontSize: 18 },
  input: {
    backgroundColor: theme.bg.elevated,
    color: theme.text.primary,
    borderRadius: theme.radius.button,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    marginBottom: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.border.default,
  },
  bodyInput: { minHeight: 140 },
  saveBtn: {
    marginTop: 8,
    backgroundColor: theme.accent.primary,
    borderRadius: theme.radius.button,
    paddingVertical: 13,
    alignItems: "center",
  },
  saveText: { color: "#fff", fontWeight: "700", letterSpacing: 0.3 },
});
