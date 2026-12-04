import "react-native-url-polyfill/auto";
import "expo-sqlite/localStorage/install";
import { createClient } from "@supabase/supabase-js";

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!url || !key) {
  throw new Error("Check your Supabase settings in .env.local.");
}

export const supabase = createClient(url, key, {
  auth: {
    storage: localStorage,
    detectSessionInUrl: false,
  },
});