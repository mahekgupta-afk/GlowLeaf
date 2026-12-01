import "./globals.css";
import Link from "next/link";
import type { Metadata, Viewport } from "next";

export const metadata: Metadata = { title: "Glowleaf Creator Outreach", description: "Upload a creator roster, track every invitation, get one summary." };
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="topbar">
          <div className="topbar-in">
            <Link href="/" className="brand"><span className="brand-dot" aria-hidden />Glowleaf Outreach</Link>
            <nav className="nav" aria-label="Main">
              <Link href="/">Dashboard</Link>
              <a href="/Glowleaf_Input_Template.xlsx" download>Template</a>
              <Link href="/admin">Admin</Link>
            </nav>
          </div>
        </header>
        {children}
      </body>
    </html>
  );
}
