import type { OAuthConfig, OAuthUserConfig } from "next-auth/providers";

export interface LlaveMXProfile {
  sub?: string;
  curp?: string;
  nombre?: string;
  primer_apellido?: string;
  segundo_apellido?: string;
  email?: string;
  telefono?: string;
  id?: string;
}

/**
 * LlaveMX OAuth 2.0 custom provider for Auth.js (next-auth v5).
 *
 * Important: LlaveMX uses `redirect_url` (not the standard `redirect_uri`).
 * The sandbox environment is https://val-llave.infotec.mx/oauth.xhtml
 *
 * Register your application at: https://www.integracion.llave.gob.mx/
 * to obtain client_id, client_secret, and the token/userinfo endpoint URLs.
 */
export function LlaveMX(
  options: OAuthUserConfig<LlaveMXProfile>
): OAuthConfig<LlaveMXProfile> {
  const isProd = process.env.NODE_ENV === "production";
  const baseUrl = isProd
    ? "https://www.llave.gob.mx"
    : "https://val-llave.infotec.mx";

  const tokenUrl =
    process.env.LLAVEMX_TOKEN_URL ?? `${baseUrl}/oauth/token`;
  const userinfoUrl =
    process.env.LLAVEMX_USERINFO_URL ?? `${baseUrl}/oauth/userinfo`;

  return {
    id: "llavemx",
    name: "Llave MX",
    type: "oauth",
    clientId: options.clientId,
    clientSecret: options.clientSecret,
    authorization: {
      url: `${baseUrl}/oauthV2.xhtml`,
      params: {
        // LlaveMX uses redirect_url instead of redirect_uri
        redirect_url: process.env.NEXTAUTH_URL + "/api/auth/callback/llavemx",
        response_type: "code",
      },
    },
    token: tokenUrl,
    userinfo: userinfoUrl,
    checks: ["state"],
    profile(profile: LlaveMXProfile) {
      const id = profile.sub ?? profile.curp ?? profile.id ?? "";
      return {
        id,
        name: [profile.nombre, profile.primer_apellido, profile.segundo_apellido]
          .filter(Boolean)
          .join(" "),
        email: profile.email ?? null,
        image: null,
        curp: profile.curp ?? null,
        telefono: profile.telefono ?? null,
        primer_apellido: profile.primer_apellido ?? null,
        segundo_apellido: profile.segundo_apellido ?? null,
      };
    },
    style: {
      logo: "/icons/llavemx.svg",
      bg: "#1a3c6b",
      text: "#fff",
    },
  };
}
