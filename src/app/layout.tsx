import "./globals.css";
import Link from "next/link";
import { Inter, Libre_Baskerville } from "next/font/google";
import type { Metadata, Viewport } from "next";
import { Leaf } from "@/components/Icons";

const inter = Inter({ subsets: ["latin"], variable: "--f-inter", display: "swap" });
const serif = Libre_Baskerville({ subsets: ["latin"], weight: "400", variable: "--f-serif", display: "swap" });

export const metadata: Metadata = { title: "Glowleaf Creator Outreach", description: "Upload a creator roster, track every invitation, and get one summary." };
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#F5F3ED" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${serif.variable}`}>
      <body>
        <header className="topbar">
          <div className="topbar-in">
            <Link href="/" className="brand"><span className="logo"><Leaf size={17} /></span><span>Glowleaf<span className="hide-xs"> Outreach</span></span></Link>
            <nav className="nav" aria-label="Main">
              <Link href="/">Dashboard</Link>
              <a href="/Glowleaf_Input_Template.xlsx" download>Template</a>
              <Link href="/admin">Admin</Link>
              <Link href="/#start" className="cta">Start a campaign</Link>
            </nav>
          </div>
        </header>
        {children}
        <footer className="footer">Replies are read automatically. Fees are never agreed above the approved maximum.</footer>
      </body>
    </html>
  );
}
