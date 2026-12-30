import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

// Every page reads live data from the database.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Ahmedabad RO Leads",
  description: "RO water purifier & water filter business leads for Ahmedabad",
};

const NAV = [
  { href: "/", label: "Overview" },
  { href: "/businesses", label: "Businesses" },
  { href: "/collect", label: "Collect & Import" },
  { href: "/duplicates", label: "Duplicates" },
  { href: "/exports", label: "Exports" },
];

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full">
        <header className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-8 gap-y-2 px-6 py-3">
            <Link href="/" className="font-semibold text-slate-900">
              Ahmedabad RO Leads
            </Link>
            <nav className="flex flex-wrap gap-1 text-sm">
              {NAV.map((n) => (
                <Link key={n.href} href={n.href} className="rounded-md px-3 py-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900">
                  {n.label}
                </Link>
              ))}
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-7xl px-6 py-6">{children}</main>
      </body>
    </html>
  );
}
