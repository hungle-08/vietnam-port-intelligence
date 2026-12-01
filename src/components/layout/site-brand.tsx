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
        <BrandLogo size={25} />
      </span>
      <span className="site-brand-text">
        <span className="site-brand-title">
          Vietnam Port
          <span className="site-brand-pill" aria-hidden="true">
            INTEL
          </span>
        </span>
        <span className="site-brand-tagline-desktop">
          {locale === "vi"
            ? "Dữ liệu cảng biển & thương mại"
            : "Maritime & trade intelligence"}
        </span>
        <span className="site-brand-tagline-mobile">
          {locale === "vi" ? "Dữ liệu cảng biển" : "Port intelligence"}
        </span>
      </span>
    </Link>
  );
}
