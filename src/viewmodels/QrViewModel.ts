import { useEffect, useRef, useState } from "react";
import { Share } from "react-native";
import qrcode from "qrcode-generator";
import { insertGeneratedQr, listGeneratedQrs, type SavedQr } from "../services/generatedQrs";

type SaveState = "idle" | "saving" | "saved" | "error";
type ShareState = "idle" | "shared" | "error";

export function useQrViewModel() {
  const [text, setText] = useState("");
  const [matrix, setMatrix] = useState<boolean[][]>([]);
  const [error, setError] = useState("");
  const [shared, setShared] = useState(false);
  const [shareState, setShareState] = useState<ShareState>("idle");
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [savedQrs, setSavedQrs] = useState<SavedQr[]>([]);
  const [savedLoadFailed, setSavedLoadFailed] = useState(false);
  const saveInFlight = useRef(false);

  async function loadSaved() {
    try {
      setSavedQrs(await listGeneratedQrs());
      setSavedLoadFailed(false);
    } catch {
      setSavedLoadFailed(true);
    }
  }

  useEffect(() => {
    void loadSaved();
  }, []);

  function changeText(value: string) {
    if (saveInFlight.current) return;
    setText(value);
    setMatrix([]);
    setError("");
    setShared(false);
    setShareState("idle");
    setSaveState("idle");
  }

  function generate() {
    if (saveInFlight.current) return;
    if (!text.trim()) {
      setError("Enter a link or text first.");
      return;
    }
    if (text.trim().length > 300) {
      setError("Use 300 characters or fewer for this preview.");
      return;
    }
    try {
      // Convert Unicode text to UTF-8 bytes for the QR library.
      qrcode.stringToBytes = (value: string) => {
        const encoded = encodeURIComponent(value);
        const bytes: number[] = [];
        for (let i = 0; i < encoded.length; i++) {
          if (encoded[i] === "%") { bytes.push(parseInt(encoded.slice(i + 1, i + 3), 16)); i += 2; }
          else bytes.push(encoded.charCodeAt(i));
        }
        return bytes;
      };
      const code = qrcode(0, "M");
      code.addData(text.trim());
      code.make();
      const rows = [];
      for (let row = 0; row < code.getModuleCount(); row++) {
        const cells = [];
        for (let col = 0; col < code.getModuleCount(); col++)
          cells.push(code.isDark(row, col));
        rows.push(cells);
      }
      setMatrix(rows);
      setError("");
      setShared(false);
    } catch {
      setError("Unable to generate this code. Try shorter text.");
    }
  }
  async function saveQr() {
    if (!matrix.length || saveInFlight.current || saveState === "saved") return;

    saveInFlight.current = true;
    setSaveState("saving");
    try {
      await insertGeneratedQr(text.trim());
      setSaveState("saved");
      void loadSaved();
    } catch {
      setSaveState("error");
    } finally {
      saveInFlight.current = false;
    }
  }

  // Opens the phone's share sheet with the QR content (FR7).
  async function share() {
    if (!matrix.length) return;
    try {
      const result = await Share.share({ message: text.trim() });
      setShared(result.action !== Share.dismissedAction);
      setShareState(result.action === Share.dismissedAction ? "idle" : "shared");
    } catch {
      setShareState("error");
    }
  }

  // Tapping a saved code puts it back in the box so it can be generated again.
  function reuse(content: string) {
    changeText(content);
  }

  return {
    text, changeText, matrix, error, generate, shared, setShared, saveQr, saveState,
    share, shareState, savedQrs, savedLoadFailed, reuse,
  };
}
