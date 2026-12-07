import type { Metadata } from "next";
import localFont from "next/font/local";
import { ThemeProvider } from "@/components/theme-provider";
import "./globals.css";

const dmSans = localFont({
  src: [
    { path: "../../public/fonts/DMSans-Regular.ttf", weight: "400" },
    { path: "../../public/fonts/DMSans-Medium.ttf", weight: "500" },
    { path: "../../public/fonts/DMSans-Bold.ttf", weight: "700" },
  ],
  variable: "--font-dm-sans",
  display: "swap",
});

const roboto = localFont({
  src: [
    { path: "../../public/fonts/Roboto-Regular.ttf", weight: "400" },
    { path: "../../public/fonts/Roboto-Medium.ttf", weight: "500" },
    { path: "../../public/fonts/Roboto-Bold.ttf", weight: "700" },
  ],
  variable: "--font-roboto",
  display: "swap",
});

const googleSansFlex = localFont({
  src: "../../public/fonts/GoogleSansFlex-Regular.ttf",
  variable: "--font-google-sans-flex",
  weight: "400",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "EventForge",
    template: "%s · EventForge",
  },
  description: "Create events, manage registrations, and welcome your guests.",
  manifest: "/manifest.json",
  icons: {
    icon: "/eventforge-mark.svg",
    apple: "/eventforge-mark.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${dmSans.variable} ${roboto.variable} ${googleSansFlex.variable}`}
    >
      <body className="antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-[var(--surface)] focus:px-4 focus:py-2 focus:font-semibold"
        >
          Skip to main content
        </a>
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
