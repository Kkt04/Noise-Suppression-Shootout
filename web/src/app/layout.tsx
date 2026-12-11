import type { Metadata } from "next";
import "./globals.css";
import { SharedAudioProvider } from "@/lib/audioContext";
import { Navbar } from "@/components/Navbar";

export const metadata: Metadata = {
  title: "Noise Suppression Shootout — Interactive Audio Research Lab",
  description:
    "Discover how noise suppression changes speech quality, intelligibility, and Whisper speech recognition.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen botanical-aura flex flex-col">
        <SharedAudioProvider>
          <Navbar />
          <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
            {children}
          </main>
          <footer className="border-t border-[#8da38e]/20 py-6 text-center text-xs text-[#556259]">
            Noise Suppression Shootout — Open-source evaluation & benchmarking lab (no models trained). Data sourced directly from local CSVs.
          </footer>
        </SharedAudioProvider>
      </body>
    </html>
  );
}
