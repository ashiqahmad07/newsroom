import type { Metadata } from "next";
import "./globals.css";
import { BreakingNewsTicker } from "../components/BreakingNewsTicker";
import { Footer } from "../components/Footer";
import { Navbar } from "../components/Navbar";
import { ScrollToTop } from "../components/ScrollToTop";
import { fontClassNames } from "../lib/fonts";
import { fetchAlerts } from "../lib/delivery";

export const metadata: Metadata = {
  title: "দৈনিক সংবাদ — বাংলাদেশের সর্বশেষ খবর",
  description:
    "বাংলাদেশ ও বিশ্বের সর্বশেষ সংবাদ, রাজনীতি, খেলা, বিনোদন, ব্যবসা, প্রযুক্তি এবং আরও অনেক কিছু পড়ুন দৈনিক সংবাদে।",
  keywords: "বাংলাদেশ, সংবাদ, খবর, রাজনীতি, খেলা, বিনোদন",
  openGraph: {
    title: "দৈনিক সংবাদ",
    description: "বাংলাদেশের সর্বশেষ খবর ও তথ্য",
    locale: "bn_BD",
    type: "website",
  },
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const alerts = await fetchAlerts();

  return (
    <html lang="bn" suppressHydrationWarning className={fontClassNames}>
      <body className={fontClassNames}>
        <BreakingNewsTicker alerts={alerts} />
        <Navbar />
        {children}
        <Footer />
        <ScrollToTop />
      </body>
    </html>
  );
}
