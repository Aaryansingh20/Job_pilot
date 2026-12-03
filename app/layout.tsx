import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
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

export const metadata: Metadata = {
  title: "Job Pilot — Career & Application Workspace",
  description:
    "Job platform workspace for tailoring resumes, checking job fit, and tracking applications.",
};

const THEME_INIT_SCRIPT = `(function(){try{var P={aurora:["#07090A","#B8F36B","#2DD4BF","#8B5CF6","#C7F28B","#7CE8D9","#C4B5FD"],sunset:["#0A0708","#FF8A5B","#FFC857","#E5489A","#FFB294","#FFD98E","#EE82BC"],ocean:["#07090B","#5EEAD4","#38BDF8","#6366F1","#93F2E3","#7DD3FC","#9A9DF6"],orchid:["#09070B","#F0ABFC","#818CF8","#22D3EE","#F5C6FD","#ACB4FB","#6FE2F4"],ember:["#0A0707","#FF6B4A","#FFB020","#B4235A","#FF9D87","#FFCA6B","#CE6E92"],mono:["#080909","#FFFFFF","#A1A1AA","#52525B","#D4D4D8","#A1A1AA","#CBD5E1"]};var raw=localStorage.getItem("job_pilot_settings_v7");var s=raw?JSON.parse(raw):{};var mode=s.themeMode||(s.darkMode===false?"light":"dark");var isDark=mode==="system"?window.matchMedia("(prefers-color-scheme: dark)").matches:mode!=="light";var r=document.documentElement;r.classList.toggle("dark",isDark);var p=P[s.darkPreset]||P.aurora;var norm=function(h){if(typeof h!=="string")return"";h=h.trim();if(/^#[0-9a-fA-F]{6}$/.test(h))return h.toUpperCase();if(/^#[0-9a-fA-F]{3}$/.test(h))return("#"+h[1]+h[1]+h[2]+h[2]+h[3]+h[3]).toUpperCase();return""};var luma=function(h){var n=parseInt(h.slice(1),16);return(((n>>16)&255)*299+((n>>8)&255)*587+(n&255)*114)/1000};var cBg=norm(s.customBgHex);var bg=isDark?(cBg&&luma(cBg)<120?cBg:p[0]):(cBg&&luma(cBg)>165?cBg:"#F5F7F6");var cAcc=norm(s.customAccentHex);var accRaw=cAcc||p[1];var acc=!isDark&&accRaw==="#FFFFFF"?"#18181B":accRaw;var ink=luma(acc)>=145?"#07090A":"#FFFFFF";var g1=isDark?(cAcc&&cAcc!==p[1]?cAcc:p[1]):(cAcc&&cAcc!==p[1]?cAcc:p[4]);var g2=isDark?p[2]:p[5];var g3=isDark?p[3]:p[6];var st=r.style;st.setProperty("--bg",bg);st.setProperty("--accent",acc);st.setProperty("--accent-ink",ink);st.setProperty("--glow-1",g1);st.setProperty("--glow-2",g2);st.setProperty("--glow-3",g3);st.setProperty("--background",bg);st.setProperty("--primary",acc);st.setProperty("--primary-foreground",ink);if(typeof s.fontSizePx==="number"&&s.fontSizePx>=13&&s.fontSizePx<=18){st.fontSize=s.fontSizePx+"px"}}catch(e){}})();`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${plusJakarta.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full font-sans">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
