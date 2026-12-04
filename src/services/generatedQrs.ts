import { supabase } from "./supabase";

export async function insertGeneratedQr(content: string) {
  const { error } = await supabase.from("generated_qrs").insert({ content });
  if (error) throw error;
}
