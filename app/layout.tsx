import type { Metadata } from "next";
import { Suspense } from "react";
import { WeglotProvider } from "@weglot/translate-react/react/next";
import {
  Inter,
  JetBrains_Mono,
  Playfair_Display,
  Plus_Jakarta_Sans,
} from "next/font/google";
import { AppShell } from "@/components/app-shell";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta",
  subsets: ["latin"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
});

const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
  style: ["normal", "italic"],
});

const APP_URL =
  process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://job-pilot-sand.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(APP_URL),
  title: {
    default: "Job Pilot — Career & Application Workspace",
    template: "%s | Job Pilot",
  },
  description:
    "Job platform workspace for discovering live roles, checking honest ATS fit, tailoring resumes, and tracking applications.",
  openGraph: {
    type: "website",
    siteName: "Job Pilot",
    title: "Job Pilot — Career & Application Workspace",
    description:
      "Search live jobs across 16+ boards, score honest ATS fit, build tailored resumes, and track applications in one focused workspace.",
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: "Job Pilot — Career & Application Workspace",
    description:
      "Search live jobs across 16+ boards, score honest ATS fit, build tailored resumes, and track applications.",
  },
};

const THEME_INIT_SCRIPT = `(function(){try{var P={mono:["#000000","#FFFFFF","#A1A1AA","#52525B","#D4D4D8","#A1A1AA","#CBD5E1"],aurora:["#020504","#10B981","#059669","#065F46","#C7F28B","#7CE8D9","#C4B5FD"],sunset:["#050402","#F59E0B","#D97706","#7C2D12","#FDE68A","#F59E0B","#FDBA74"],ocean:["#020408","#3B82F6","#2563EB","#1E3A8A","#BAE6FD","#93C5FD","#A5B4FC"],orchid:["#040307","#8B5CF6","#7C3AED","#3730A3","#DDD6FE","#C4B5FD","#A5B4FC"],ember:["#060203","#F43F5E","#E11D48","#881337","#FECDD3","#FDA4AF","#FBCFE8"]};var raw=localStorage.getItem("job_pilot_settings_v8");var s=raw?JSON.parse(raw):{};var mode=s.themeMode||(s.darkMode===false?"light":"dark");var isDark=mode==="system"?window.matchMedia("(prefers-color-scheme: dark)").matches:mode!=="light";var r=document.documentElement;r.classList.toggle("dark",isDark);var p=P[s.darkPreset]||P.mono;var norm=function(h){if(typeof h!=="string")return"";h=h.trim();if(/^#[0-9a-fA-F]{6}$/.test(h))return h.toUpperCase();if(/^#[0-9a-fA-F]{3}$/.test(h))return("#"+h[1]+h[1]+h[2]+h[2]+h[3]+h[3]).toUpperCase();return""};var luma=function(h){var n=parseInt(h.slice(1),16);return(((n>>16)&255)*299+((n>>8)&255)*587+(n&255)*114)/1000};var cBg=norm(s.customBgHex);var bg=isDark?(cBg&&luma(cBg)<120?cBg:p[0]):(cBg&&luma(cBg)>165?cBg:"#FFFFFF");var cAcc=norm(s.customAccentHex);var accRaw=cAcc||p[1];var acc=!isDark&&accRaw==="#FFFFFF"?"#18181B":accRaw;var ink=luma(acc)>=145?"#000000":"#FFFFFF";var g1=isDark?(cAcc&&cAcc!==p[1]?cAcc:p[1]):(cAcc&&cAcc!==p[1]?cAcc:p[4]);var g2=isDark?p[2]:p[5];var g3=isDark?p[3]:p[6];var st=r.style;st.setProperty("--bg",bg);st.setProperty("--accent",acc);st.setProperty("--accent-ink",ink);st.setProperty("--glow-1",g1);st.setProperty("--glow-2",g2);st.setProperty("--glow-3",g3);st.setProperty("--background",bg);st.setProperty("--primary",acc);st.setProperty("--primary-foreground",ink);if(typeof s.fontSizePx==="number"&&s.fontSizePx>=13&&s.fontSizePx<=18){st.fontSize=s.fontSizePx+"px"}}catch(e){}})();`;

const WEGLOT_ENABLED = Boolean(process.env.WEGLOT_API_KEY);

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${plusJakarta.variable} ${jetbrainsMono.variable} ${playfair.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full font-sans">
        {WEGLOT_ENABLED ? (
          <Suspense>
            <WeglotProvider>
              <AppShell>{children}</AppShell>
            </WeglotProvider>
          </Suspense>
        ) : (
          <AppShell>{children}</AppShell>
        )}
      </body>
    </html>
  );
}
