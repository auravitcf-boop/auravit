const PUBLIC_PATHS = new Set(["/auth", "/rotas", "/rastreio", "/pontos"]);

export function isPublicPath(pathname: string): boolean {
  return (
    pathname === "/" ||
    PUBLIC_PATHS.has(pathname.replace(/\/$/, "")) ||
    pathname.startsWith("/produto/") ||
    pathname.startsWith("/pedido/") ||
    pathname.startsWith("/p/") ||
    pathname.startsWith("/r/") ||
    pathname.startsWith("/e/") ||
    pathname.startsWith("/pix/")
  );
}
