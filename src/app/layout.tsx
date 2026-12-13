import type { ReactNode } from "react";
import { Providers } from "./providers";
import "./globals.css";

export const metadata = {
  title: "Quillow Wallet · Confidential Yield",
  description:
    "Fictional wallet demo: stablecoin yield through Zama Confidential Vaults on Sepolia, with every access and decryption explained.",
};

// Per request: the wallet and SDK state only exist in the browser.
export const dynamic = "force-dynamic";

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body suppressHydrationWarning>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
