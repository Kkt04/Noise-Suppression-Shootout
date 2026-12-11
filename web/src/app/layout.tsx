import type { Metadata } from "next";
import "./globals.css";
import { SharedAudioProvider } from "@/lib/audioContext";
import { ThemeProvider } from "@/lib/themeContext";
import { Navbar } from "@/components/Navbar";
import { PageTransition } from "@/components/PageTransition";

export const metadata: Metadata = {
  title: "Noise Suppression Shootout — Audio Intelligence Research Lab",
  description:
    "An experimental benchmarking platform measuring how noise suppression algorithms preserve speech while removing background noise.",
};

const THEME_INIT_SCRIPT = `(function(){try{var s=localStorage.getItem('ns-theme');var d=s?s==='dark':window.matchMedia('(prefers-color-scheme: dark)').matches;if(d)document.documentElement.classList.add('dark');}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen meadow-aura flex flex-col text-[var(--text-primary)]">
        <ThemeProvider>
          <SharedAudioProvider>
            <Navbar />
            <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12 overflow-x-clip">
              <PageTransition>{children}</PageTransition>
            </main>
            <footer className="border-t border-[var(--hairline)] py-7 text-center text-xs text-[var(--text-muted)]">
              Noise Suppression Shootout — Open-source evaluation & benchmarking lab (no models trained). Sourced directly from local experiment CSVs.
            </footer>
          </SharedAudioProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
