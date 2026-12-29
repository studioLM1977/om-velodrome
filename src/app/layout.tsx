import { FanProvider } from "@/components/fan/FanProvider";
import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
import "@fontsource/barlow-condensed/700.css";
import "./globals.css";
import { AppProvider } from "@/components/layout/AppProvider";
import { AppShell } from "@/components/layout/AppShell";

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
    icon: { url: "/icons/icon-192.png?v=2026-2", sizes: "192x192", type: "image/png" },
    apple: { url: "/icons/apple-touch-icon.png?v=2026-2", sizes: "180x180", type: "image/png" },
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
      className="dark"
      suppressHydrationWarning
    >
      <head>
        <script
          dangerouslySetInnerHTML={{ __html: ANTI_FLASH_THEME_SCRIPT }}
        />
      </head>
      <body className="antialiased">
        <AppProvider>
          <FanProvider><AppShell>{children}</AppShell></FanProvider>
        </AppProvider>
      </body>
    </html>
  );
}
