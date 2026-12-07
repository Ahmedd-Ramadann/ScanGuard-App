import React, { useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import { useAnalysis } from "../../viewmodels/AnalysisProvider";
import { Page, Header, AppButton, Notice, Tag, s } from "../components/UI";
import { Detail, ScreenProps } from "../components/Details";
import { formatDate } from "../../viewmodels/ScanDetailsViewModel";
import { useScanSecurity } from "../../viewmodels/ScanSecurityViewModel";
export function ScanDetailsScreen({
  onBack,
  footer,
  onReport,
}: ScreenProps & { onReport: () => void }) {
  const { currentScan: scan, deleteScan } = useAnalysis();
  const security = useScanSecurity(scan);
  const [confirm, setConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(false);
  const active = useRef(false);

  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);

  async function confirmDelete() {
    if (!scan || deleting) return;
    setDeleting(true);
    setDeleteError(false);
    try {
      await deleteScan(scan.id);
      if (active.current) onBack();
    } catch {
      if (active.current) setDeleteError(true);
    } finally {
      if (active.current) setDeleting(false);
    }
  }

  return (
    <Page
      header={<Header title="Scan details" onBack={onBack} />}
      footer={footer}
    >
      <Tag label="SAVED SCAN" />
      <Text style={s.title}>{scan?.title || "No scan selected"}</Text>
      {!scan && (
        <Notice
          tone="error"
          title="Scan not found"
          message="This scan may have been deleted. Go back and choose one from History."
        />
      )}
      {scan && (
        <>
          <View style={s.card}>
            <Detail label="Content" value={scan.content} />
            <Detail label="Code format" value={scan.format} />
            <Detail label="Captured" value={formatDate(scan.scannedAt)} />
            <Detail
              label="Security status"
              value={security}
            />
          </View>
          {scan.kind === "url" && (
            <AppButton title="View security report" onPress={onReport} />
          )}
          {confirm ? (
            <View style={s.card}>
              <Text style={s.sectionTitle}>Delete this scan?</Text>
              <Text style={s.body}>
                This removes the scan from your saved history.
              </Text>
              {deleteError && (
                <Notice
                  tone="error"
                  title="Couldn't delete this scan"
                  message="Check your connection and try again."
                />
              )}
              <AppButton
                title="Confirm delete"
                loading={deleting}
                onPress={confirmDelete}
              />
              <AppButton
                secondary
                title="Cancel"
                disabled={deleting}
                onPress={() => {
                  setDeleteError(false);
                  setConfirm(false);
                }}
              />
            </View>
          ) : (
            <AppButton
              title="Delete scan"
              secondary
              onPress={() => setConfirm(true)}
            />
          )}
        </>
      )}
    </Page>
  );
}
