import "./globals.css";
import Link from "next/link";
import type { Metadata, Viewport } from "next";
import { Leaf } from "@/components/Icons";

export const metadata: Metadata = { title: "Glowleaf Creator Outreach", description: "Upload a creator roster, track every invitation, and get one summary." };
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="topbar">
          <div className="topbar-in">
            <Link href="/" className="brand"><span className="logo"><Leaf size={17} /></span><span>Glowleaf<span className="hide-xs"> Outreach</span></span></Link>
            <nav className="nav" aria-label="Main">
              <Link href="/">Dashboard</Link>
              <Link href="/demo">Sample campaign</Link>
              <a href="/Glowleaf_Input_Template.xlsx" download>Template</a>
              <Link href="/admin">Admin</Link>
            </nav>
          </div>
        </header>
        {children}
        <footer className="footer">Replies are read automatically. Fees are never agreed above the approved maximum.</footer>
      </body>
    </html>
  );
}
