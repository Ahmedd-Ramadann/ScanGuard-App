import React, { useState } from "react";
import { Text, View } from "react-native";
import { useAnalysis } from "../../viewmodels/AnalysisProvider";
import { useBackupViewModel } from "../../viewmodels/BackupViewModel";
import { Page, Header, AppButton, Notice, s, Icon, Tag } from "../components/UI";
import { Detail, ScreenProps } from "../components/Details";
export function BackupRestoreScreen({ onBack, footer }: ScreenProps) {
  const data = useAnalysis();
  const drive = useBackupViewModel(data.loadHistory);
  const [confirm, setConfirm] = useState(false);
  const busy = drive.status === "loading";
  return (
    <Page
      header={<Header title="Backup & restore" onBack={onBack} />}
      footer={footer}
    >
      <Text style={s.title}>Keep a copy.{"\n"}Keep control.</Text>
      <Tag label="GOOGLE DRIVE" />
      <View style={s.card}>
        <Icon name="cloud-outline" size={38} />
        <Text style={s.sectionTitle}>
          {drive.connected ? "Connected to Google Drive" : "Connect to Google Drive"}
        </Text>
        <Text style={s.body}>
          {drive.connected
            ? "Your backup is saved as a ScanGuard file in your Google Drive."
            : "Sign in with Google to back up your scan history."}
        </Text>
        <AppButton
          title={drive.connected ? "Disconnect" : "Connect Google account"}
          secondary
          disabled={busy || drive.signInCode !== ""}
          onPress={() => {
            setConfirm(false);
            if (drive.connected) drive.disconnect();
            else drive.connect();
          }}
        />
      </View>
      {drive.signInCode !== "" && (
        <View style={s.card}>
          <Text style={s.sectionTitle}>Finish signing in on Google</Text>
          <Text style={s.body}>
            Your code is copied. On the Google page, paste it, sign in and allow Drive.
            {"\n"}(Or open {drive.signInPage.replace(/^https?:\/\//, "")} on any computer and type it.)
          </Text>
          <Text style={s.title} selectable>
            {drive.signInCode}
          </Text>
          <Text style={s.small}>Then come back here. ScanGuard connects by itself.</Text>
          <AppButton title="Copy code & open Google" onPress={drive.openGooglePage} />
          <AppButton title="Cancel sign-in" secondary onPress={drive.cancelSignIn} />
        </View>
      )}
      <View style={s.card}>
        <Detail
          label="Saved scans"
          value={
            data.historyState === "loading"
              ? "Loading…"
              : data.historyState === "error"
                ? "Could not load"
                : String(data.records.length)
          }
        />
        <Detail
          label="Last Drive backup"
          value={drive.lastBackup || "No backup yet"}
        />
      </View>
      <AppButton
        title={busy ? "Working…" : "Back up to Google Drive"}
        loading={busy}
        disabled={!drive.connected}
        onPress={drive.backup}
      />
      <AppButton
        title="Restore from Google Drive"
        secondary
        disabled={!drive.connected || !drive.hasBackup || busy}
        onPress={() => setConfirm(true)}
      />
      {confirm && (
        <View style={s.card}>
          <Text style={s.label}>Add the scans from your Drive backup that are missing from your history?</Text>
          <AppButton
            title="Confirm restore"
            disabled={busy}
            onPress={() => {
              setConfirm(false);
              drive.restore();
            }}
          />
          <AppButton
            secondary
            title="Cancel restore"
            disabled={busy}
            onPress={() => setConfirm(false)}
          />
        </View>
      )}
      {drive.status === "error" && (
        <Notice tone="error" title="Backup action failed" message={drive.message} />
      )}
      {drive.status === "success" && drive.message !== "" && (
        <Notice title="Done" message={drive.message} />
      )}
      <Text style={s.small}>
        ScanGuard can only see its own backup file, not your other Drive files.
      </Text>
    </Page>
  );
}
