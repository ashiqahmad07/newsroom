import { Noto_Sans_Bengali, Inter } from "next/font/google";

/** https://fonts.google.com/noto/specimen/Noto+Sans+Bengali */
export const notoSansBengali = Noto_Sans_Bengali({
  subsets: ["bengali"],
  weight: ["300", "400", "500", "600", "700", "800", "900"],
  variable: "--font-noto-bengali",
  display: "swap",
});

export const inter = Inter({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

export const fontClassNames = `${notoSansBengali.variable} ${inter.variable} ${notoSansBengali.className}`;
