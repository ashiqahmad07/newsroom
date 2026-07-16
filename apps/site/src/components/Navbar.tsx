"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { formatBengaliDate } from "../lib/bn-date";
import { SECTIONS, sectionHref } from "../lib/sections";

export function Navbar() {
  const today = formatBengaliDate(Date.now());
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const navLinks = [
    { slug: "", nameBn: "প্রচ্ছদ", href: "/" },
    ...SECTIONS.map((c) => ({
      slug: c.slug,
      nameBn: c.nameBn,
      href: sectionHref(c.slug),
    })),
  ];

  return (
    <header className={`site-header${menuOpen ? " is-menu-open" : ""}`}>
      <div className="header-top">
        <div className="container header-top-inner">
          <span className="header-date">{today}</span>
          <Link
            href="/"
            className="header-logo"
            onClick={() => setMenuOpen(false)}
          >
            দৈনিক সংবাদ
          </Link>
          <div className="header-utils">
            <Link href="/search" className="header-util-btn" aria-label="Search">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.35-4.35" />
              </svg>
            </Link>
            <button
              type="button"
              className="nav-menu-btn"
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
              aria-controls="mobile-nav-panel"
              onClick={() => setMenuOpen((v) => !v)}
            >
              {menuOpen ? (
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
                </svg>
              ) : (
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M3 18h18v-2H3v2zm0-5h18v-2H3v2zm0-7v2h18V6H3z" />
                </svg>
              )}
            </button>
          </div>
        </div>
      </div>

      <nav className="header-nav" aria-label="Main navigation">
        <div className="container header-nav-inner">
          <Link href="/" className="nav-home-btn" aria-label="Home">
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z" />
            </svg>
          </Link>

          <div className="nav-categories">
            {SECTIONS.slice(0, 10).map((cat) => {
              const href = sectionHref(cat.slug);
              return (
                <Link
                  key={cat.slug}
                  href={href}
                  className={`nav-link${pathname === href ? " active" : ""}`}
                >
                  {cat.nameBn}
                </Link>
              );
            })}
          </div>
        </div>
      </nav>

      <div
        id="mobile-nav-panel"
        className={`mobile-nav-panel${menuOpen ? " is-open" : ""}`}
        aria-hidden={!menuOpen}
      >
        <div
          className="mobile-nav-backdrop"
          onClick={() => setMenuOpen(false)}
          aria-hidden="true"
        />
        <div
          className="mobile-nav-sheet"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div className="mobile-nav-head">
            <span className="mobile-nav-title">মেনু</span>
            <button
              type="button"
              className="mobile-nav-close"
              onClick={() => setMenuOpen(false)}
              aria-label="Close menu"
            >
              ✕
            </button>
          </div>
          <div className="mobile-nav-links">
            {navLinks.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`mobile-nav-link${active ? " active" : ""}`}
                  onClick={() => setMenuOpen(false)}
                >
                  {item.nameBn}
                </Link>
              );
            })}
            <Link
              href="/search"
              className="mobile-nav-link mobile-nav-search"
              onClick={() => setMenuOpen(false)}
            >
              🔍 অনুসন্ধান
            </Link>
          </div>
        </div>
      </div>
    </header>
  );
}
