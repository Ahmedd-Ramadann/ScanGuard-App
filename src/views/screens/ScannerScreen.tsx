import React, { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import type { BarcodeSettings } from "expo-camera";
import type { ScanRecord } from "../../model/types/ScanRecord";
import { useScannerViewModel } from "../../viewmodels/ScannerViewModel";
import { AppButton, Header, IconButton, Notice, Page, s } from "../components/UI";
import { colors as c } from "../theme/theme";

const qrSettings: BarcodeSettings = { barcodeTypes: ["qr"] };

type Props = {
  onBack: () => void;
  onResult: (scan: ScanRecord) => void;
  footer: React.ReactNode;
};

export function ScannerScreen({ onBack, onResult, footer }: Props) {
  const vm = useScannerViewModel(onResult);
  const [permission, requestPermission, getPermission] = useCameraPermissions();
  const [permissionError, setPermissionError] = useState(false);
  const [cameraError, setCameraError] = useState(false);

  async function allowCamera() {
    setPermissionError(false);
    try {
      if (permission?.canAskAgain) await requestPermission();
      else await getPermission();
    } catch {
      setPermissionError(true);
    }
  }

  return (
    <Page footer={footer} header={<Header title="Scan a code" onBack={onBack} />}>
      <View style={{ gap: 8 }}>
        <Text
          accessibilityRole="header"
          style={[s.title, { fontSize: 30, lineHeight: 36 }]}
        >
          What’s behind the code?
        </Text>
        <Text style={s.body}>Point your camera at a QR code.</Text>
      </View>

      {!permission && (
        <Text accessibilityLiveRegion="polite" style={s.body}>
          Checking camera permission…
        </Text>
      )}

      {permission && !permission.granted && (
        <View style={{ gap: 12 }}>
          <Notice
            tone={permissionError ? "error" : "neutral"}
            title="Camera access needed"
            message={
              permission.canAskAgain
                ? "Allow camera access to scan a QR code."
                : "Allow camera access in your device or browser settings, then tap Check permission."
            }
          />
          <AppButton
            title={permission.canAskAgain ? "Allow camera access" : "Check permission"}
            onPress={() => void allowCamera()}
          />
        </View>
      )}

      {permission?.granted && cameraError && (
        <View style={{ gap: 12 }}>
          <Notice
            tone="error"
            title="Couldn't start the camera"
            message="Close any other app using the camera and try again."
          />
          <AppButton title="Try again" onPress={() => setCameraError(false)} />
        </View>
      )}

      {permission?.granted && !cameraError && (
        <>
          <View style={a.viewfinder}>
            <CameraView
              style={StyleSheet.absoluteFill}
              facing="back"
              enableTorch={vm.torch}
              barcodeScannerSettings={qrSettings}
              onBarcodeScanned={({ data }) => vm.captureQr(data)}
              onMountError={() => setCameraError(true)}
            />
            <View pointerEvents="none" style={a.target}>
              <View style={[a.corner, a.topLeft]} />
              <View style={[a.corner, a.topRight]} />
              <View style={[a.corner, a.bottomLeft]} />
              <View style={[a.corner, a.bottomRight]} />
            </View>
          </View>
          <View style={[s.row, { justifyContent: "space-between" }]}>
            <Text style={[s.body, { flex: 1 }]}>Keep the QR code inside the frame.</Text>
            <IconButton
              name={vm.torch ? "flash" : "flash-outline"}
              label={vm.torch ? "Turn off flashlight" : "Turn on flashlight"}
              active={vm.torch}
              toggle
              onPress={vm.toggleTorch}
            />
          </View>
          {vm.emptyCode && (
            <Notice
              tone="error"
              title="This QR code is empty"
              message="Try scanning a different code."
            />
          )}
        </>
      )}

      <Notice
        title="Preview the content first"
        message="Scanned links stay closed until you choose to open them."
      />
    </Page>
  );
}

const a = StyleSheet.create({
  viewfinder: {
    height: 280,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 26,
    backgroundColor: c.surface,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  target: {
    width: "75%",
    maxWidth: 210,
    aspectRatio: 1,
  },
  corner: {
    position: "absolute",
    width: 34,
    height: 34,
    borderColor: c.accentSoft,
  },
  topLeft: {
    left: 0,
    top: 0,
    borderLeftWidth: 3,
    borderTopWidth: 3,
    borderTopLeftRadius: 13,
  },
  topRight: {
    right: 0,
    top: 0,
    borderRightWidth: 3,
    borderTopWidth: 3,
    borderTopRightRadius: 13,
  },
  bottomLeft: {
    left: 0,
    bottom: 0,
    borderLeftWidth: 3,
    borderBottomWidth: 3,
    borderBottomLeftRadius: 13,
  },
  bottomRight: {
    right: 0,
    bottom: 0,
    borderRightWidth: 3,
    borderBottomWidth: 3,
    borderBottomRightRadius: 13,
  },
});
