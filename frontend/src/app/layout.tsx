import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { WorkspaceProvider } from "@/contexts/workspace-context";
import { PortalProvider } from "@/contexts/portal-context";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const inter = Inter({
  variable: "--font-sans",
  subsets: ["latin"],
});

const mono = JetBrains_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "FlowDesk — Enterprise Copilot",
  description:
    "Knowledge base, QA, and ticket processing for FlowDesk workspaces",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${mono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col font-sans">
        <WorkspaceProvider>
          <PortalProvider>
            {children}
            <Toaster richColors position="bottom-right" />
          </PortalProvider>
        </WorkspaceProvider>
      </body>
    </html>
  );
}
