const PUBLIC_PATHS = new Set(["/auth", "/rotas", "/rastreio"]);

export function isPublicPath(pathname: string): boolean {
  return (
    PUBLIC_PATHS.has(pathname.replace(/\/$/, "")) ||
    pathname.startsWith("/pedido/") ||
    pathname.startsWith("/p/") ||
    pathname.startsWith("/r/") ||
    pathname.startsWith("/e/")
  );
}
