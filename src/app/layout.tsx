import type { Metadata } from "next";
import "./globals.css";
import { currentUser } from "@/lib/auth";
import { Nav } from "@/components/client";

export const metadata: Metadata = { title: "Marvel Profit Wars", description: "A private weekly profit competition" };
export const dynamic = "force-dynamic";

export default async function Layout({ children }: { children: React.ReactNode }) {
  const u = await currentUser();
  return (
    <html lang="en">
      <head>
        <link href="https://fonts.googleapis.com/css2?family=Rajdhani:wght@500;700&family=Inter:wght@400;500;600&display=swap" rel="stylesheet" />
        <style>{`:root{--font-display:'Rajdhani';--font-body:'Inter'}`}</style>
      </head>
      <body>
        <div className="shell" data-theme={u?.theme}>
          <Nav user={u ? { name: u.displayName, admin: u.role === "admin" } : null} />
          <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
        </div>
      </body>
    </html>
  );
}
