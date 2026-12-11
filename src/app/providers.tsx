"use client";

import { useState, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ZamaProvider } from "@zama-fhe/react-sdk";
import { createConfig as createZamaConfig } from "@zama-fhe/react-sdk/wagmi";
import { indexedDBStorage, type ZamaConfig } from "@zama-fhe/sdk";
import { web } from "@zama-fhe/sdk/web";
import { createConfig, createStorage, http, WagmiProvider } from "wagmi";
import { injected } from "wagmi/connectors/injected";
import { chain, fheChain } from "@/lib/config";

const isBrowser = typeof window !== "undefined";

// Module-level: recreating either config on re-render would reset wagmi and the SDK.
export const wagmiConfig = createConfig({
  chains: [chain],
  connectors: [injected()],
  transports: { [chain.id]: http(chain.rpcUrls.default.http[0]) },
  storage: createStorage({ storage: isBrowser ? window.localStorage : undefined }),
  ssr: true,
});

// The relayer needs an absolute URL; the SSR placeholder never issues requests.
const origin = isBrowser ? window.location.origin : "http://localhost";

const zamaConfig: ZamaConfig = createZamaConfig({
  wagmiConfig,
  chains: [{ ...fheChain, relayerUrl: `${origin}/api/relayer` }],
  relayers: { [chain.id]: web() },
  storage: indexedDBStorage,
  permitStorage: indexedDBStorage,
});

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());
  return (
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>
        <ZamaProvider config={zamaConfig}>{children}</ZamaProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}
