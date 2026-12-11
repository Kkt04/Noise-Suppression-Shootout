import type { Metadata } from "next";
import "./globals.css";
import { SharedAudioProvider } from "@/lib/audioContext";
import { Navbar } from "@/components/Navbar";

export const metadata: Metadata = {
  title: "Noise Suppression Shootout — Audio Intelligence Research Lab",
  description:
    "An experimental benchmarking platform measuring how noise suppression algorithms preserve speech while removing background noise.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen meadow-aura flex flex-col text-[#181622]">
        <SharedAudioProvider>
          <Navbar />
          <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
            {children}
          </main>
          <footer className="border-t border-[#181622]/[0.08] py-7 text-center text-xs text-[#5d586e]">
            Noise Suppression Shootout — Open-source evaluation & benchmarking lab (no models trained). Sourced directly from local experiment CSVs.
          </footer>
        </SharedAudioProvider>
      </body>
    </html>
  );
}
