import type { Metadata } from "next";
import "./globals.css";
import { ThemeProvider } from "./providers";
import Navbar from "./components/Navbar";
import Sidebar from "./components/Sidebar";

export const metadata: Metadata = {
  title: "BlockFlow",
  description: "Hyperliquid crypto analytics",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      {/* The theme class is applied before paint so dark mode never flashes white. */}
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem("bf-theme")||(window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");if(t==="dark")document.documentElement.classList.add("dark");}catch(e){}})();`,
          }}
        />
      </head>
      <body className="antialiased">
        <ThemeProvider>
          <Navbar />
          <Sidebar />
          {/* z-10 lifts content above the fixed grid + vignette painted on <body>. */}
          <main className="relative z-10 ml-56 mt-14 min-h-[calc(100vh-3.5rem)]">
            {children}
          </main>
        </ThemeProvider>
      </body>
    </html>
  );
}
