export const ROLE_ADMIN = "ADMIN";
/** Solo Blog: no ve ni consulta ningún otro módulo. */
export const ROLE_MARKETING = "MARKETING";

export const BLOG_ROLES: string[] = [ROLE_ADMIN, ROLE_MARKETING];
export const BLOG_HOME = "/dashboard/blog";

/** Lo único de /api que puede usar Marketing: iniciar sesión y subir imágenes. */
export const MARKETING_API_PREFIXES = ["/api/auth", "/api/upload"];

export function marketingMayOpen(pathname: string): boolean {
  if (pathname.startsWith("/api/")) return MARKETING_API_PREFIXES.some((p) => pathname === p || (p === "/api/auth" && pathname.startsWith(p + "/")));
  return pathname === BLOG_HOME || pathname.startsWith(BLOG_HOME + "/");
}
