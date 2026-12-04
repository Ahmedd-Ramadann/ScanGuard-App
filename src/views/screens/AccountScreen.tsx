import React, { useState } from "react";
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from "react-native";
import type { User } from "@supabase/supabase-js";
import { signOut } from "../../services/auth";
import { useProfilePhoto } from "../../viewmodels/ProfilePhotoViewModel";
import type { ScreenProps } from "../components/Details";
import { AppButton, Header, Icon, Notice, Page, s } from "../components/UI";
import { colors as c } from "../theme/theme";

export function AccountScreen({ user, onBack, footer }: ScreenProps & { user: User }) {
  const [signingOut, setSigningOut] = useState(false);
  const [signOutFailed, setSignOutFailed] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [failedPhotoUri, setFailedPhotoUri] = useState<string | null>(null);
  const photo = useProfilePhoto(user.id);
  const storedName = user.user_metadata.full_name;
  const name = typeof storedName === "string" ? storedName.trim() : "";
  const email = user.email?.trim();
  const displayName = name || email || "ScanGuard account";
  const initials = name.split(/\s+/).slice(0, 2)
    .map((part) => Array.from(part)[0] ?? "")
    .join("")
    .toUpperCase();

  async function leaveAccount() {
    setSignOutFailed(false);
    setSigningOut(true);
    try {
      await signOut();
    } catch {
      setSignOutFailed(true);
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <Page header={<Header title="Account" onBack={onBack} />} footer={footer}>
      <View style={styles.profile}>
        <View style={styles.avatarRing} accessible={false} importantForAccessibility="no-hide-descendants">
          <View style={styles.avatar}>
            {photo.uri && photo.uri !== failedPhotoUri ? (
              <Image
                source={{ uri: photo.uri }}
                style={styles.avatarImage}
                resizeMode="cover"
                onError={() => setFailedPhotoUri(photo.uri)}
              />
            ) : initials ? (
              <Text style={styles.initials}>{initials}</Text>
            ) : (
              <Icon name="person-outline" color={c.accentSoft} size={30} />
            )}
          </View>
        </View>
        <View style={styles.identity}>
          <Text accessibilityRole="header" style={styles.name}>{displayName}</Text>
          {name && email ? <Text style={[s.body, styles.email]}>{email}</Text> : null}
        </View>
        <View style={styles.photoActions}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: photo.busy || signingOut, busy: photo.busy }}
            disabled={photo.busy || signingOut}
            onPress={() => {
              setConfirmRemove(false);
              setFailedPhotoUri(null);
              void photo.changePhoto();
            }}
            style={({ pressed }) => [styles.photoButton, pressed && styles.signOutPressed]}
          >
            {photo.busy ? (
              <ActivityIndicator color={c.accentSoft} size="small" />
            ) : (
              <Icon name="image-outline" size={17} color={c.accentSoft} />
            )}
            <Text style={styles.photoButtonText}>{photo.uri ? "Change photo" : "Add photo"}</Text>
          </Pressable>
          {photo.uri && !confirmRemove && (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: photo.busy || signingOut }}
              disabled={photo.busy || signingOut}
              onPress={() => setConfirmRemove(true)}
              style={styles.removeButton}
            >
              <Text style={s.small}>Remove photo</Text>
            </Pressable>
          )}
        </View>
      </View>

      {confirmRemove && (
        <View style={s.card}>
          <Text style={s.label}>Remove your profile photo?</Text>
          <AppButton title="Remove photo" onPress={() => {
            setConfirmRemove(false);
            void photo.removePhoto();
          }} disabled={signingOut || photo.busy} />
          <AppButton title="Cancel" secondary onPress={() => setConfirmRemove(false)} />
        </View>
      )}
      {photo.error !== "" && <Notice title="Profile photo" message={photo.error} tone="error" />}

      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={signingOut ? "Signing out" : "Sign out"}
          accessibilityHint="Signs you out on this device."
          accessibilityState={{ busy: signingOut, disabled: signingOut }}
          disabled={signingOut}
          onPress={leaveAccount}
          style={({ pressed }) => [styles.signOut, pressed && styles.signOutPressed]}
        >
          <View style={styles.actionIcon}>
            <Icon name="log-out-outline" color={c.red} size={23} />
          </View>
          <View style={styles.actionText}>
            <Text style={styles.actionTitle}>{signingOut ? "Signing out…" : "Sign out"}</Text>
            <Text style={s.small}>On this device</Text>
          </View>
          {signingOut && <ActivityIndicator color={c.red} />}
        </Pressable>
        {signOutFailed && (
          <Notice title="Couldn't sign out" message="Check your connection and try again." tone="error" />
        )}
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  profile: {
    alignItems: "center",
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 28,
    gap: 20,
    paddingHorizontal: 20,
    paddingVertical: 32,
  },
  avatarRing: {
    borderWidth: 1,
    borderColor: c.accent,
    borderRadius: 44,
    padding: 5,
    backgroundColor: c.raised,
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: c.border,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  avatarImage: { width: "100%", height: "100%" },
  initials: { color: c.accentSoft, fontSize: 26, fontWeight: "700" },
  identity: { alignSelf: "stretch", gap: 6 },
  name: {
    color: c.text,
    fontSize: 25,
    lineHeight: 32,
    fontWeight: "700",
    textAlign: "center",
  },
  email: { textAlign: "center" },
  photoActions: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8 },
  photoButton: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 14,
  },
  photoButtonText: { color: c.accentSoft, fontSize: 13, fontWeight: "600" },
  removeButton: { minHeight: 44, justifyContent: "center", paddingHorizontal: 10 },
  actions: { gap: 12 },
  signOut: {
    minHeight: 76,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 20,
    backgroundColor: c.surface,
  },
  signOutPressed: { backgroundColor: c.raised },
  actionIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: c.raised,
    alignItems: "center",
    justifyContent: "center",
  },
  actionText: { flex: 1, gap: 2 },
  actionTitle: { color: c.red, fontSize: 15, fontWeight: "700" },
});
