import { createClient } from "@supabase/supabase-js";

// Initialize Supabase client
export const supabase = createClient(
  process.env.SUPABASE_URL || "",
  process.env.SUPABASE_SECRET_KEY || "",
);

export const BUCKET_NAME = process.env.SUPABASE_BUCKET_NAME!;
console.log(`📦 Using Supabase bucket: ${BUCKET_NAME}`);
