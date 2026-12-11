"use client";

import { useConnect, useConnection, useDisconnect, useSwitchChain } from "wagmi";
import { injected } from "wagmi/connectors/injected";
import { chain, short } from "@/lib/config";
import { describeError } from "@/lib/errors";

/** Wallet header: connect MetaMask, and require Sepolia before any write. */
export function ConnectBar() {
  const { address, chainId, isConnected } = useConnection();
  const connect = useConnect();
  const { mutate: disconnect } = useDisconnect();
  const switchChain = useSwitchChain();
  const wrongChain = isConnected && chainId !== chain.id;

  if (!isConnected) {
    return (
      <div className="connect-bar">
        <button
          className="btn btn-primary"
          disabled={connect.isPending}
          onClick={() => connect.mutate({ connector: injected() })}
        >
          {connect.isPending ? "Confirm in your wallet…" : "Connect wallet"}
        </button>
        {connect.error && <p className="error">{describeError(connect.error, "Could not connect")}</p>}
      </div>
    );
  }

  return (
    <div className="connect-bar">
      <span className="pill">{short(address!)}</span>
      {wrongChain ? (
        <button
          className="btn btn-warn"
          disabled={switchChain.isPending}
          onClick={() => switchChain.mutate({ chainId: chain.id })}
        >
          {switchChain.isPending ? "Switching…" : "Switch to Sepolia"}
        </button>
      ) : (
        <span className="pill pill-ok">Sepolia</span>
      )}
      <button className="btn btn-ghost" onClick={() => disconnect({})}>
        Disconnect
      </button>
    </div>
  );
}

/** True when a write can be sent: connected, and on Sepolia. */
export function useCanWrite() {
  const { isConnected, chainId, address } = useConnection();
  return { canWrite: isConnected && chainId === chain.id, account: address };
}
