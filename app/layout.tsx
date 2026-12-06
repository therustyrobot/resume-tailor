import "./globals.css";
import Link from "next/link";

export const metadata = { title: "Resume Tailor" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="top">
          <Link href="/" className="brand">Resume Tailor</Link>
          <nav>
            <Link href="/">Jobs</Link>
            <Link href="/jobs/base">Base resume</Link>
            <Link href="/settings">Settings</Link>
          </nav>
        </header>
        {children}
      </body>
    </html>
  );
}
