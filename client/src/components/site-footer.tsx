import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { APP_NAME } from "@/lib/branding";
import { SupportLink } from "@/components/support-box";

interface CmsPageSummary {
  slug: string;
  title: string;
}

/**
 * Nav links here come straight from the map_pages CMS collection
 * (nav_order set, published) — adding a new page in Directus with a
 * nav_order is enough to add it here too, no code change required.
 */
export function SiteFooter() {
  const { data: pages } = useQuery<CmsPageSummary[]>({ queryKey: ["/api/pages"] });

  return (
    <footer className="border-t border-border/80 mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex flex-col items-center gap-2 sm:flex-row sm:gap-5">
          <p className="text-sm text-muted-foreground">
            &copy; {new Date().getFullYear()} {APP_NAME}
          </p>
          <SupportLink />
        </div>
        <nav className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
          {pages?.map((page) => (
            <Link
              key={page.slug}
              href={`/pages/${page.slug}`}
              className="text-sm text-muted-foreground hover:text-foreground transition-colors"
              data-testid={`link-footer-page-${page.slug}`}
            >
              {page.title}
            </Link>
          ))}
          {/* Static page in client/public, shared across sites, so a plain <a> rather than a wouter Link. */}
          <a
            href="/terms.html"
            className="text-sm text-muted-foreground hover:text-foreground transition-colors"
            data-testid="link-footer-terms"
          >
            Terms &amp; refunds
          </a>
        </nav>
      </div>
    </footer>
  );
}
