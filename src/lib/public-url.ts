/**
 * Base pública do site, usada em links enviados a clientes (ex.: pedido por link).
 *
 * O painel pode estar aberto no domínio de pré-visualização (ou em localhost),
 * que exige login do editor e devolve "Unauthorized" para quem recebe o link.
 * Nesses casos usamos sempre o domínio público oficial.
 */
export const PUBLIC_SITE_URL = "https://auravit.site";

function isShareableOrigin(host: string): boolean {
  if (!host) return false;
  if (host === "localhost" || host === "127.0.0.1" || host.endsWith(".localhost")) return false;
  if (host.includes("id-preview--")) return false;
  if (host.includes("lovableproject.com")) return false;
  if (host.endsWith("-dev.lovable.app")) return false;
  return true;
}

export function getPublicBaseUrl(): string {
  if (typeof window === "undefined") return PUBLIC_SITE_URL;
  const { hostname, origin } = window.location;
  return isShareableOrigin(hostname) ? origin : PUBLIC_SITE_URL;
}

/** Link do pedido: curto (/p/K7m2Qx9a) quando o pedido já tem código; senão o longo de antes. */
export function buildOrderLink(secureToken: string, shortCode?: string | null): string {
  if (shortCode) return `${getPublicBaseUrl()}/p/${shortCode}`;
  return `${getPublicBaseUrl()}/pedido/${secureToken}`;
}

/** Link da rota do entregador: curto (/e/K7m2Qx9a) quando a rota já tem código; senão o longo de antes. */
export function buildRouteLink(r: { id: string; secureToken?: string | null; shortCode?: string | null }): string {
  if (r.shortCode) return `${getPublicBaseUrl()}/e/${r.shortCode}`;
  return `${getPublicBaseUrl()}/rotas?id=${r.id}${r.secureToken ? `&token=${r.secureToken}` : ""}`;
}
