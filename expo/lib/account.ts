import { supabase } from "../integrations/supabase/client";

/** Changes the signed-in person's own password. */
export async function changePassword(password: string): Promise<void> {
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw error;
}
