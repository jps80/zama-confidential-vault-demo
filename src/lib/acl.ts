"use client";

// ─── On-chain ACL checks (spec: access-transparency, design D5) ───────────────
// Reads the FHEVM ACL contract of the Sepolia preset. `persistAllowed(handle, account)`
// answers "does this address hold persistent access?"; `isAllowedForDecryption(handle)`
// answers "was this handle made publicly decryptable?". Both are in the SDK's ACL ABI
// (packages/sdk/src/abi/acl.abi.ts at v3.9.2).
import { persistAllowedContract } from "@zama-fhe/sdk";
import { parseAbi, type Address, type Hex, type PublicClient } from "viem";
import { ACL_ADDRESS } from "@/lib/config";

const PUBLIC_DECRYPT_ABI = parseAbi([
  "function isAllowedForDecryption(bytes32 handle) view returns (bool)",
]);

export interface AclCheck {
  handle: Hex;
  /** Account or contract checked, or "public" for the public-decryption check. */
  subject: Address | "public";
  subjectLabel: string;
  allowed: boolean | null; // null: the read failed
}

const ZERO_HANDLE = /^0x0{64}$/;

export async function checkAcl(
  client: PublicClient,
  handle: Hex,
  subjects: { address: Address; label: string }[],
  includePublic = true,
  /** Read at this block: public RPCs are load-balanced and a node can lag the receipt's block. */
  blockNumber?: bigint,
): Promise<AclCheck[]> {
  if (ZERO_HANDLE.test(handle)) return [];
  const reads = subjects.map(async ({ address, label }): Promise<AclCheck> => {
    try {
      const { address: acl, abi, functionName, args } = persistAllowedContract(ACL_ADDRESS, handle, address);
      const allowed = (await client.readContract({ address: acl, abi, functionName, args, blockNumber })) as boolean;
      return { handle, subject: address, subjectLabel: label, allowed };
    } catch {
      return { handle, subject: address, subjectLabel: label, allowed: null };
    }
  });
  if (includePublic) {
    reads.push(
      (async (): Promise<AclCheck> => {
        try {
          const allowed = await client.readContract({
            address: ACL_ADDRESS,
            abi: PUBLIC_DECRYPT_ABI,
            functionName: "isAllowedForDecryption",
            args: [handle],
            blockNumber,
          });
          return { handle, subject: "public", subjectLabel: "Anyone (public decryption)", allowed };
        } catch {
          return { handle, subject: "public", subjectLabel: "Anyone (public decryption)", allowed: null };
        }
      })(),
    );
  }
  return Promise.all(reads);
}
