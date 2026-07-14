import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Newsroom",
  description: "Public news site",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
