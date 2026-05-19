import { Alert, Platform } from "react-native";

/**
 * Cross-platform confirm. On web (where multi-button Alert.alert is a no-op),
 * fall back to window.confirm. On native, use the standard two-button Alert.
 */
export function confirmAction(opts: {
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel?: () => void;
}): void {
  const { title, message, confirmLabel = "Confirm", cancelLabel = "Cancel" } = opts;
  if (Platform.OS === "web") {
    const ok =
      typeof window !== "undefined" &&
      typeof window.confirm === "function" &&
      window.confirm(message ? `${title}\n\n${message}` : title);
    if (ok) opts.onConfirm();
    else opts.onCancel?.();
    return;
  }
  Alert.alert(title, message, [
    { text: cancelLabel, style: "cancel", onPress: opts.onCancel },
    {
      text: confirmLabel,
      style: opts.destructive ? "destructive" : "default",
      onPress: opts.onConfirm,
    },
  ]);
}

/**
 * Cross-platform notify (single OK). Works on both native and web.
 */
export function notify(title: string, message?: string): void {
  if (Platform.OS === "web") {
    if (typeof window !== "undefined" && typeof window.alert === "function") {
      window.alert(message ? `${title}\n\n${message}` : title);
    }
    return;
  }
  Alert.alert(title, message);
}
