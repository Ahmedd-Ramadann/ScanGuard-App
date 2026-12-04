import { supabase } from "./supabase";

export async function insertGeneratedQr(content: string, imageUri: string | null = null) {
  const { error } = await supabase.from("generated_qrs").insert({ content, image_uri: imageUri });
  if (error) throw error;
}

export type SavedQr = { id: string; content: string; imageUri: string | null; createdAt: string };

// The user's last saved QR codes, newest first (RLS only returns this user's rows).
export async function listGeneratedQrs(limit = 10): Promise<SavedQr[]> {
  const { data, error } = await supabase
    .from("generated_qrs")
    .select("id, content, image_uri, created_at")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []).map((row) => ({
    id: row.id,
    content: row.content,
    imageUri: row.image_uri,
    createdAt: row.created_at,
  }));
}
