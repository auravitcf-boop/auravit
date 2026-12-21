/**
 * Só estas páginas pedem login. Todo o resto é aberto: loja, produtos (/categoria/.../nome),
 * rastreio, links de pedido e Pix. Endereço que não existe mostra "Não encontramos esta página".
 */
const PRIVATE_PREFIXES = ["/admin", "/checkout", "/minha-conta"];

export function isPublicPath(pathname: string): boolean {
  const path = pathname.replace(/\/+$/, "") || "/";
  return !PRIVATE_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`));
}
