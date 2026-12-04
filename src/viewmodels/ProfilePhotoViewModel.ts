import { useEffect, useRef, useState } from "react";
import { launchImageLibraryAsync } from "expo-image-picker";
import { loadProfilePhoto, removeProfilePhoto, saveProfilePhoto } from "../services/profilePhotos";

export function useProfilePhoto(userId: string) {
  const [uri, setUri] = useState<string | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const pending = useRef(false);

  useEffect(() => {
    let active = true;
    void loadProfilePhoto(userId)
      .then((url) => { if (active) setUri(url); })
      .catch(() => { if (active) setError("Couldn't load your photo. Reopen Account to try again."); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [userId]);

  async function changePhoto() {
    if (busy || pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.8,
      });
      if (result.canceled) return;

      const asset = result.assets[0];
      await saveProfilePhoto(userId, asset);
      setUri(asset.uri);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save your photo. Try again.");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  async function removePhoto() {
    if (busy || pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      await removeProfilePhoto(userId);
      setUri(null);
    } catch {
      setError("Couldn't remove your photo. Try again.");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return { uri, busy, error, changePhoto, removePhoto };
}
