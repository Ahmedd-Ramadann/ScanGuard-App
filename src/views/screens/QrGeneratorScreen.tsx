import React from "react";
import { Image, Pressable, Text, View } from "react-native";
import { useQrViewModel } from "../../viewmodels/QrViewModel";
import { qrImageExists } from "../../services/qrImageFile";
import { Page, Header, AppButton, Notice, s } from "../components/UI";
import { Input, ScreenProps } from "../components/Details";
import { colors as c } from "../theme/theme";
export function QrGeneratorScreen({ onBack, footer }: ScreenProps) {
  const vm = useQrViewModel();
  return (
    <Page
      header={<Header title="Create a QR code" onBack={onBack} />}
      footer={footer}
    >
      <Text accessibilityRole="header" style={s.title}>
        Your words.{"\n"}One little code.
      </Text>
      <Text style={s.body}>Turn a link or short message into a QR code.</Text>
      <Input
        label="QR code content"
        placeholder="Enter a link or text"
        value={vm.text}
        onChangeText={vm.changeText}
        autoCapitalize="sentences"
        editable={vm.saveState !== "saving"}
        multiline
      />
      <Text
        style={[s.small, vm.text.length > 300 && { color: c.red }]}
      >
        {vm.text.length}/300 characters
      </Text>
      {vm.error !== "" && (
        <Notice title="Check your input" message={vm.error} tone="error" />
      )}
      <AppButton
        title="Generate QR code"
        onPress={vm.generate}
        disabled={vm.saveState === "saving"}
      />
      {vm.matrix.length ? (
        <View style={s.card}>
          <View
            accessible
            accessibilityRole="image"
            accessibilityLabel="Generated QR code"
            accessibilityLiveRegion="polite"
            style={{
              backgroundColor: "#FFFFFF",
              padding: 24,
              alignSelf: "center",
            }}
          >
            {vm.matrix.map((row, i) => (
              <View key={i} style={{ flexDirection: "row" }}>
                {row.map((dark, j) => (
                  <View
                    key={j}
                    style={{
                      width: 180 / vm.matrix.length,
                      height: 180 / vm.matrix.length,
                      backgroundColor: dark ? "#000000" : "#FFFFFF",
                    }}
                  />
                ))}
              </View>
            ))}
          </View>
          <AppButton
            title={
              vm.saveState === "saved"
                ? "QR code saved"
                : vm.saveState === "saving"
                  ? "Saving QR code…"
                  : vm.saveState === "error"
                    ? "Try saving again"
                    : "Save QR code"
            }
            onPress={vm.saveQr}
            loading={vm.saveState === "saving"}
            disabled={vm.saveState === "saved"}
          />
          {vm.saveState === "saved" && (
            <Text accessibilityLiveRegion="polite" style={s.body}>
              {vm.savedImageUri ? "Saved to your account, and the picture is saved on this phone." : "Saved to your account."}
            </Text>
          )}
          {vm.saveState === "error" && (
            <Notice
              tone="error"
              title="Couldn’t confirm the QR save"
              message="Check your connection and try again."
            />
          )}
          <AppButton title="Share QR image" secondary icon="share-outline" onPress={() => void vm.share()} />
          {vm.shareState === "shared" && (
            <Text accessibilityLiveRegion="polite" style={s.body}>
              Shared.
            </Text>
          )}
          {vm.shareState === "error" && (
            <Notice tone="error" title="Couldn’t share" message="Sharing is not available on this device. Copy the text instead." />
          )}
        </View>
      ) : (
        <View style={s.card}>
          <Text style={s.sectionTitle}>Your code will appear here</Text>
          <Text style={s.body}>Enter content above, then tap Generate.</Text>
        </View>
      )}
      <View style={s.card}>
        <Text style={s.sectionTitle}>Your saved codes</Text>
        {vm.savedLoadFailed ? (
          <Text style={s.body}>Couldn’t load your saved codes. Check your connection.</Text>
        ) : vm.savedQrs.length === 0 ? (
          <Text style={s.body}>Codes you save will appear here.</Text>
        ) : (
          vm.savedQrs.map((qr) => (
            <View key={qr.id} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 6 }}>
              {qr.imageUri && qrImageExists(qr.imageUri) && (
                <Image
                  source={{ uri: qr.imageUri }}
                  style={{ width: 44, height: 44, borderRadius: 4, backgroundColor: "#FFFFFF" }}
                  accessibilityIgnoresInvertColors
                  accessible={false}
                />
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={"Use saved code: " + qr.content}
                onPress={() => vm.reuse(qr.content)}
                style={({ pressed }) => [{ flex: 1, gap: 2 }, pressed && { opacity: 0.6 }]}
              >
                <Text numberOfLines={1} style={s.label}>
                  {qr.content}
                </Text>
                <Text style={s.small}>{new Date(qr.createdAt).toLocaleString()}</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={"Share saved code: " + qr.content}
                onPress={() => void vm.shareSaved(qr)}
                hitSlop={8}
                style={({ pressed }) => [{ padding: 6 }, pressed && { opacity: 0.6 }]}
              >
                <Text style={s.label}>Share</Text>
              </Pressable>
            </View>
          ))
        )}
      </View>
    </Page>
  );
}
