"use client";

import { useEffect } from "react";
import Link from "next/link";
import { SECTIONS, sectionHref } from "../lib/sections";

function FooterColumn({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <details className="footer-col">
      <summary className="footer-heading">{title}</summary>
      <div className="footer-links">{children}</div>
    </details>
  );
}

export function Footer() {
  const colA = SECTIONS.slice(0, 4);
  const colB = SECTIONS.slice(4, 8);
  const colC = SECTIONS.slice(8);

  useEffect(() => {
    const syncFooterCols = () => {
      const cols = document.querySelectorAll(".footer-col");
      const isDesktop = window.matchMedia("(min-width: 769px)").matches;
      cols.forEach((col) => {
        if (isDesktop) col.setAttribute("open", "");
      });
    };

    syncFooterCols();
    window.addEventListener("resize", syncFooterCols);
    return () => window.removeEventListener("resize", syncFooterCols);
  }, []);

  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-grid">
          <div className="footer-brand-block">
            <div className="footer-brand">
              দৈনিক <span>সংবাদ</span>
            </div>
            <p className="footer-desc">
              বাংলাদেশ ও বিশ্বের সর্বশেষ সংবাদ পড়ুন দৈনিক সংবাদে। রাজনীতি,
              খেলাধুলা, বিনোদন, ব্যবসা-বাণিজ্য, প্রযুক্তি এবং জীবনযাপন বিষয়ক সব
              খবর এক জায়গায়।
            </p>
            <div className="footer-quick-links">
              <Link href="/search" className="footer-quick-link">
                অনুসন্ধান
              </Link>
              <Link href="/" className="footer-quick-link">
                প্রচ্ছদ
              </Link>
              <Link href="/privacy" className="footer-quick-link">
                গোপনীয়তা
              </Link>
              <Link href="/terms" className="footer-quick-link">
                শর্তাবলী
              </Link>
            </div>
          </div>

          <FooterColumn title="বিভাগসমূহ">
            {colA.map((cat) => (
              <Link
                key={cat.slug}
                href={sectionHref(cat.slug)}
                className="footer-link"
              >
                {cat.nameBn}
              </Link>
            ))}
          </FooterColumn>

          <FooterColumn title="আরও বিভাগ">
            {colB.map((cat) => (
              <Link
                key={cat.slug}
                href={sectionHref(cat.slug)}
                className="footer-link"
              >
                {cat.nameBn}
              </Link>
            ))}
          </FooterColumn>

          <FooterColumn title="অন্যান্য">
            {colC.map((cat) => (
              <Link
                key={cat.slug}
                href={sectionHref(cat.slug)}
                className="footer-link"
              >
                {cat.nameBn}
              </Link>
            ))}
          </FooterColumn>
        </div>

        <div className="footer-bottom">
          <p className="footer-copyright">
            © {new Date().getFullYear()} দৈনিক সংবাদ। সর্বস্বত্ব সংরক্ষিত।
          </p>
        </div>
      </div>
    </footer>
  );
}
