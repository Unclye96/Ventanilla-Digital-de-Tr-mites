import type { Session } from "next-auth";
import { isDevMode } from "@/lib/dev-store";

/**
 * Verifica si la sesión actual corresponde a un funcionario activo.
 *
 * En modo desarrollo (sin Supabase) cualquier sesión iniciada se considera
 * admin para poder probar el panel sin tabla `funcionarios` real.
 */
export async function checkAdmin(session: Session | null): Promise<boolean> {
  if (!session?.user) return false;
  if (isDevMode) return true;

  const { createServiceClient } = await import("@/lib/supabase/server");
  const supabase = await createServiceClient();
  const { data } = await supabase
    .from("funcionarios")
    .select("id")
    .eq("email", session.user.email ?? "")
    .eq("activo", true)
    .single();
  return !!data;
}
