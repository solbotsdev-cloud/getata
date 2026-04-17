import { Connection, PublicKey, clusterApiUrl } from "@solana/web3.js";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";

type Result = {
  wallet: string;
  mint: string;
  ata: string;
  exists: boolean;
  initialized: boolean;
  balance: {
    amount: string;
    decimals: number;
    uiAmount: number | null;
    uiAmountString?: string;
  } | null;
};

async function getAtaInfo(
  walletAddress: string,
  mintAddress: string
): Promise<Result> {
  const connection = new Connection(clusterApiUrl("mainnet-beta"), "confirmed");

  const walletPubkey = new PublicKey(walletAddress);
  const mintPubkey = new PublicKey(mintAddress);

  // 1) Derive ATA address from wallet + mint
  const ata = getAssociatedTokenAddressSync(mintPubkey, walletPubkey);

  // 2) Read account info
  const accountInfo = await connection.getParsedAccountInfo(ata);

  // If null, the ATA does not exist onchain
  if (!accountInfo.value) {
    return {
      wallet: walletAddress,
      mint: mintAddress,
      ata: ata.toBase58(),
      exists: false,
      initialized: false,
      balance: null,
    };
  }

  let initialized = false;

  // Parsed token account structure
  const data = accountInfo.value.data;
  if (
    typeof data === "object" &&
    "parsed" in data &&
    data.parsed &&
    typeof data.parsed === "object" &&
    "info" in data.parsed
  ) {
    const parsed = data.parsed as {
      info?: { state?: string };
      type?: string;
    };

    initialized = parsed.info?.state === "initialized";
  }

  // 3) Get token balance only if initialized
  let balance: Result["balance"] = null;

  if (initialized) {
    const tokenBalance = await connection.getTokenAccountBalance(ata);
    balance = {
      amount: tokenBalance.value.amount,
      decimals: tokenBalance.value.decimals,
      uiAmount: tokenBalance.value.uiAmount,
      uiAmountString: tokenBalance.value.uiAmountString,
    };
  }

  return {
    wallet: walletAddress,
    mint: mintAddress,
    ata: ata.toBase58(),
    exists: true,
    initialized,
    balance,
  };
}

// Example usage:
// wallet = owner wallet public key
// mint = token mint public key
async function main() {
  const wallet = process.argv[2];
  const mint = process.argv[3];

  if (!wallet || !mint) {
    console.log("Usage: npx ts-node index.ts <WALLET_PUBKEY> <MINT_PUBKEY>");
    process.exit(1);
  }

  try {
    const result = await getAtaInfo(wallet, mint);
    console.log(JSON.stringify(result, null, 2));
  } catch (error) {
    console.error("Error:", error);
  }
}

main();