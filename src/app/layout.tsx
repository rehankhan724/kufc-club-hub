import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { AppProvider } from "@/components/AppContext";
import { ClubShell } from "@/components/ClubShell";

const barlow = Barlow_Condensed({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-barlow",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jakarta",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["500", "700"],
  variable: "--font-jetbrains",
});

export const metadata: Metadata = {
  title: "KUFC | Khajrana United FC",
  description:
    "Official digital club hub for Khajrana United FC (Est. 2013, Indore). Managed by Coach Ubed R Khan.",
  manifest: "/manifest.json",
  icons: {
    icon: "/logos/kufc-icon-192.png",
    apple: "/logos/kufc-icon-512.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#090C11",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${barlow.variable} ${jakarta.variable} ${jetbrains.variable} h-full dark`}
    >
      <body className="min-h-full bg-[#090C11] text-[#F8FAFC] antialiased selection:bg-[#F2B705]/30 selection:text-[#FFD147]">
        <AppProvider>
          <ClubShell>{children}</ClubShell>
        </AppProvider>
      </body>
    </html>
  );
}
