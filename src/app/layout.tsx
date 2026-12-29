import type { Metadata, Viewport } from "next";
import { Inter, Outfit } from "next/font/google";
import "./globals.css";
import { AppProvider } from "@/components/layout/AppProvider";
import { AppShell } from "@/components/layout/AppShell";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-outfit",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "OM — Nuit du Vélodrome",
    template: "%s · OM Vélodrome",
  },
  description:
    "Application PWA dédiée à l'Olympique de Marseille : calendrier, scores en direct, classements, effectif, comparateur de joueurs et statistiques.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "OM Vélodrome",
  },
  icons: {
    icon: "/icons/icon-192.png?v=2026",
    apple: "/icons/apple-touch-icon.png?v=2026",
  },
};

export const viewport: Viewport = {
  themeColor: "#060D1A",
  width: "device-width",
  initialScale: 1,
};

const ANTI_FLASH_THEME_SCRIPT = `
try {
  var saved = window.localStorage.getItem('om-theme');
  if (saved === 'light') {
    document.documentElement.classList.remove('dark');
  } else {
    document.documentElement.classList.add('dark');
  }
} catch (e) {
  document.documentElement.classList.add('dark');
}
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="fr"
      className={`dark ${inter.variable} ${outfit.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script
          dangerouslySetInnerHTML={{ __html: ANTI_FLASH_THEME_SCRIPT }}
        />
      </head>
      <body className="antialiased">
        <AppProvider>
          <AppShell>{children}</AppShell>
        </AppProvider>
      </body>
    </html>
  );
}
