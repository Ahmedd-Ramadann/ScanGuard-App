import React from "react";
import { Text, View } from "react-native";
import { useAnalysis } from "../../viewmodels/AnalysisProvider";
import { useCleanLinkViewModel } from "../../viewmodels/CleanLinkViewModel";
import { Page, Header, Notice, AppButton, Tag, s } from "../components/UI";
import { Detail, ScreenProps } from "../components/Details";
export function CleanLinkScreen({ onBack, footer }: ScreenProps) {
  const { currentScan } = useAnalysis();
  const vm = useCleanLinkViewModel(currentScan?.content || "");
  return (
    <Page
      header={<Header title="Clean link" onBack={onBack} />}
      footer={footer}
    >
      <Text style={s.title}>Less tracking.{"\n"}Same destination.</Text>
      <Text style={s.body}>
        Review the known tracking parameters before removing them.
      </Text>
      <View style={s.card}>
        <Detail
          label="Original link"
          value={currentScan?.content || "No URL selected"}
        />
      </View>
      {vm.error !== "" ? (
        <Notice tone="error" title="Cannot clean this link" message={vm.error} />
      ) : (
        <>
          <View style={s.card}>
            <Text style={s.sectionTitle}>Detected parameters</Text>
            {vm.removed.length ? (
              vm.removed.map((name) => (
                <Tag key={name} label={name} tone="amber" />
              ))
            ) : (
              <Text style={s.body}>No known tracking parameters found.</Text>
            )}
          </View>
          <AppButton
            title={
              vm.cleaned
                ? "Tracking parameters removed"
                : "Remove tracking parameters"
            }
            disabled={vm.cleaned || !vm.removed.length}
            onPress={vm.clean}
          />
        </>
      )}
      {vm.showResult && (
        <View style={s.card}>
          <Detail label="Cleaned link" value={vm.cleanedLink} />
          <AppButton title="Copy cleaned link" onPress={vm.copy} />
        </View>
      )}
      {vm.message !== "" &&
        (vm.copyFailed ? (
          <Notice tone="error" title="Copy failed" message={vm.message} />
        ) : (
          <Text accessibilityLiveRegion="polite" style={s.body}>
            {vm.message}
          </Text>
        ))}
      <Notice
        title="Cleaning is not a security check"
        message="Removing tracking parameters does not make a malicious link safe. Some websites may behave differently without these parameters."
        tone="amber"
      />
    </Page>
  );
}
