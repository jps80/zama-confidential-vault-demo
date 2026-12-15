import type { ReactNode } from "react";
import { Providers } from "./providers";
import "./globals.css";

export const metadata = {
  title: "Norvane & Kestrel · Zama Confidential Vaults demo",
  description:
    "Two fictional exchanges offering stablecoin yield through the same Zama Confidential Vault on Sepolia; each sees only its own positions.",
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
