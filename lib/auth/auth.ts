import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { LlaveMX } from "./llavemx-provider";
import { createServiceClient } from "@/lib/supabase/server";

const hasSupabase = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.SUPABASE_SERVICE_ROLE_KEY
);

const hasLlaveMX = Boolean(
  process.env.LLAVEMX_CLIENT_ID && process.env.LLAVEMX_CLIENT_SECRET
);

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    ...(hasLlaveMX
      ? [
          LlaveMX({
            clientId: process.env.LLAVEMX_CLIENT_ID!,
            clientSecret: process.env.LLAVEMX_CLIENT_SECRET!,
          }),
        ]
      : []),
    Credentials({
      id: "dev-login",
      name: "Acceso de desarrollo",
      credentials: {},
      async authorize() {
        return {
          id: "dev-user-001",
          name: "Ciudadano de Prueba",
          email: "dev@example.com",
          // Campos extra propagados al token via callbacks
          curp: "PRUE800101HDFXXX01",
          primer_apellido: "Prueba",
          segundo_apellido: "Demo",
          telefono: null,
        } as unknown as import("next-auth").User;
      },
    }),
  ],
  callbacks: {
    async signIn({ user, profile, account }) {
      // En modo dev-login no hay perfil OAuth ni Supabase configurado:
      // simplemente permitimos la sesión.
      if (account?.provider === "dev-login") return true;
      if (!hasSupabase) return true;

      try {
        const supabase = await createServiceClient();
        const llaveMxId = user.id;

        const lmProfile = profile as {
          curp?: string;
          nombre?: string;
          primer_apellido?: string;
          segundo_apellido?: string;
          email?: string;
          telefono?: string;
        };

        await supabase.from("usuarios").upsert(
          {
            llave_mx_id: llaveMxId,
            curp: lmProfile?.curp ?? null,
            nombre: lmProfile?.nombre ?? user.name ?? null,
            apellido_paterno: lmProfile?.primer_apellido ?? null,
            apellido_materno: lmProfile?.segundo_apellido ?? null,
            email: user.email ?? null,
            telefono: lmProfile?.telefono ?? null,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "llave_mx_id" }
        );

        return true;
      } catch (err) {
        console.error("Error upserting user:", err);
        return false;
      }
    },
    async jwt({ token, user, profile, account }) {
      if (user) {
        token.llaveMxId = user.id;
        if (account?.provider === "dev-login") {
          token.curp = (user as { curp?: string | null }).curp ?? null;
        } else {
          token.curp = (profile as { curp?: string })?.curp ?? null;
        }
      }
      return token;
    },
    async session({ session, token }) {
      session.user.id = token.llaveMxId as string;
      (session.user as { curp?: string | null }).curp = token.curp as
        | string
        | null;
      return session;
    },
  },
  pages: {
    signIn: "/login",
    error: "/login",
  },
  session: { strategy: "jwt" },
});
