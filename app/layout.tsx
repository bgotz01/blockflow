import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "./providers";
import Navbar from "./components/Navbar";
import Sidebar from "./components/Sidebar";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "BlockFlow",
  description: "Hyperliquid crypto analytics",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased bg-white dark:bg-black`}>
        <ThemeProvider>
          <Navbar />
          <Sidebar />
          <main className="ml-56 mt-14 min-h-[calc(100vh-3.5rem)] bg-zinc-50 dark:bg-zinc-950">
            {children}
          </main>
        </ThemeProvider>
      </body>
    </html>
  );
}
