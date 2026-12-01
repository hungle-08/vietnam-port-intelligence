import Link from "next/link";
import { BrandLogo } from "./brand-logo";
import type { Locale } from "@/lib/i18n";

export function SiteBrand({
  locale,
  href = `/${locale}`,
}: {
  locale: Locale;
  href?: string;
}) {
  return (
    <Link
      href={href}
      className="site-brand"
      aria-label="Vietnam Port Intelligence"
    >
      <span className="site-brand-icon">
        <BrandLogo size={23} />
      </span>
      <span className="site-brand-wordmark">
        <span className="site-brand-name">Vietnam Port</span>
        <span className="site-brand-sub">INTELLIGENCE</span>
      </span>
    </Link>
  );
}
