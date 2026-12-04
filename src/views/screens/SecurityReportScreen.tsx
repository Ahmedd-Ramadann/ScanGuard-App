import React from "react";
import { Text, View } from "react-native";
import { useAnalysis } from "../../viewmodels/AnalysisProvider";
import { urlCheckLabels, useUrlAnalysis } from "../../viewmodels/UrlAnalysisViewModel";
import { useLocalReport } from "../../viewmodels/SecurityReportViewModel";
import { inspectLink } from "../../model/services/TrackingCleaner";
import { Page, Header, Notice, AppButton, s } from "../components/UI";
import { Detail, ScreenProps } from "../components/Details";

export function SecurityReportScreen({
  onBack,
  footer,
  onClean,
}: ScreenProps & { onClean: () => void }) {
  const { currentScan } = useAnalysis();
  const vm = useUrlAnalysis(currentScan);
  const report = useLocalReport(currentScan, vm.analysis);
  const link = inspectLink(currentScan?.kind === "url" ? currentScan.content : "");
  const canReviewLink = link.valid && ["http:", "https:"].includes(link.protocol);
  const canCheck = canReviewLink && vm.scanId !== null;
  const foundThreat = vm.status === "threat_detected";
  const unavailable = vm.status === "unavailable";

  return (
    <Page header={<Header title="Security report" onBack={onBack} />} footer={footer}>
      <Text accessibilityRole="header" style={s.title}>Link security</Text>
      <Notice
        title={
          vm.checking ? "Checking link…" :
          vm.isLoading ? "Loading saved report…" :
          urlCheckLabels[vm.status]
        }
        tone={foundThreat || unavailable ? "error" : "amber"}
        message={
          vm.checking ? "Waiting for Google Safe Browsing." :
          vm.isLoading ? "Reading the result saved with this scan." :
          foundThreat ? "Google Safe Browsing flagged this link as a potential threat. Avoid opening it." :
          unavailable ? "The online check could not be completed. Try again." :
          vm.status === "no_known_threats" ? "Google Safe Browsing found no matching threats. Use care when opening unfamiliar links." :
          canCheck ? "Checking sends the URL to Google Safe Browsing." :
          "A saved website scan is required for an online check."
        }
      />
      <View style={s.card}>
        <Detail label="Domain" value={link.domain || "No URL selected"} />
        <Detail label="Protocol" value={link.protocol || "Unknown"} />
        <Detail label="Tracking parameters" value={String(link.removed.length)} />
        {foundThreat && report.threatNames !== "" && (
          <Detail label="Threat categories" value={report.threatNames} />
        )}
        {!unavailable && vm.analysis?.checked_at && (
          <Detail label="Checked" value={new Date(vm.analysis.checked_at).toLocaleString()} />
        )}
      </View>
      {canReviewLink && (
        <View style={s.card}>
          <Text style={s.sectionTitle}>Local warnings</Text>
          {report.local.findings.length ? (
            report.local.findings.map((finding) => (
              <Text key={finding} style={s.body}>
                • {finding}
              </Text>
            ))
          ) : (
            <Text style={s.body}>No local warnings for this link.</Text>
          )}
        </View>
      )}
      <Text style={s.small}>
        This report checks the original scanned URL only. It does not follow redirects or check the
        page the link may lead to, and the cleaned link is not checked separately.
      </Text>
      <AppButton
        title={vm.checking ? "Checking link…" : unavailable ? "Try again" : "Check with Google"}
        loading={vm.checking}
        disabled={!canCheck || vm.isLoading}
        onPress={vm.runCheck}
      />
      <AppButton
        title="Review tracking parameters"
        secondary
        onPress={onClean}
        disabled={!canReviewLink}
      />
    </Page>
  );
}
