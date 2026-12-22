import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";

const BASE_URL = "https://auravit.site";

interface SitemapEntry {
  path: string;
  lastmod?: string;
  changefreq?: "always" | "hourly" | "daily" | "weekly" | "monthly" | "yearly" | "never";
  priority?: string;
}

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        const today = new Date().toISOString().slice(0, 10);
        const entries: SitemapEntry[] = [{ path: "/", changefreq: "daily", priority: "1.0", lastmod: today }];

        // Dynamic: one entry per publicly visible product
        try {
          const { listProducts, listCatalogCategories } = await import("@/services/db");
          const { productHref, slugify } = await import("@/utils/product-url");
          const { buildCategoryTree, flattenTree, pathStartsWith, productCategoryPath } = await import(
            "@/utils/category-tree"
          );
          const products = await listProducts(true);
          const cats = await listCatalogCategories().catch(() => []);
          const { isRestrictedProduct } = await import("@/types");
          for (const { path } of flattenTree(buildCategoryTree(cats))) {
            const inside = products.filter((p) => pathStartsWith(productCategoryPath(p, cats), path));
            if (!inside.some((p) => p.available && p.publicVisible) || inside.some((p) => isRestrictedProduct(p))) continue;
            entries.push({ path: `/${path.map(slugify).join("/")}`, changefreq: "weekly", priority: "0.9", lastmod: today });
          }
          for (const p of products) {
            // Tirzepatidas não vão para o Google.
            if (isRestrictedProduct(p)) continue;
            entries.push({
              path: productHref(p, cats),
              changefreq: "weekly",
              priority: "0.8",
              lastmod: today,
            });
          }
        } catch (err) {
          // Never fail the sitemap on data errors — keep static routes indexable.
          console.error("[sitemap] failed to load products:", err);
        }

        const urls = entries.map((e) =>
          [
            `  <url>`,
            `    <loc>${BASE_URL}${e.path}</loc>`,
            e.lastmod ? `    <lastmod>${e.lastmod}</lastmod>` : null,
            e.changefreq ? `    <changefreq>${e.changefreq}</changefreq>` : null,
            e.priority ? `    <priority>${e.priority}</priority>` : null,
            `  </url>`,
          ]
            .filter(Boolean)
            .join("\n"),
        );

        const xml = [
          `<?xml version="1.0" encoding="UTF-8"?>`,
          `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`,
          ...urls,
          `</urlset>`,
        ].join("\n");

        return new Response(xml, {
          headers: {
            "Content-Type": "application/xml; charset=utf-8",
            "Cache-Control": "public, max-age=3600",
          },
        });
      },
    },
  },
});
