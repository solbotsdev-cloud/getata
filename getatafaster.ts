import { Connection, PublicKey } from "@solana/web3.js";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import dotenv from "dotenv";

dotenv.config();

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
    uiAmountString: string;
  } | null;
};

async function getAtaInfo(
  walletAddress: string,
  mintAddress: string,
  rpcUrl: string
): Promise<Result> {
  const connection = new Connection(rpcUrl, "confirmed");

  const walletPubkey = new PublicKey(walletAddress);
  const mintPubkey = new PublicKey(mintAddress);

  const ata = getAssociatedTokenAddressSync(mintPubkey, walletPubkey);

  const accountInfo = await connection.getParsedAccountInfo(ata);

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

  const data = accountInfo.value.data;

  if (
    typeof data !== "object" ||
    !("parsed" in data) ||
    !data.parsed ||
    typeof data.parsed !== "object" ||
    !("info" in data.parsed)
  ) {
    return {
      wallet: walletAddress,
      mint: mintAddress,
      ata: ata.toBase58(),
      exists: true,
      initialized: false,
      balance: null,
    };
  }

  const parsed = data.parsed as {
    info?: {
      state?: string;
      tokenAmount?: {
        amount: string;
        decimals: number;
        uiAmount: number | null;
        uiAmountString: string;
      };
    };
  };

  const initialized = parsed.info?.state === "initialized";
  const tokenAmount = parsed.info?.tokenAmount;

  return {
    wallet: walletAddress,
    mint: mintAddress,
    ata: ata.toBase58(),
    exists: true,
    initialized,
    balance:
      initialized && tokenAmount
        ? {
            amount: tokenAmount.amount,
            decimals: tokenAmount.decimals,
            uiAmount: tokenAmount.uiAmount,
            uiAmountString: tokenAmount.uiAmountString,
          }
        : null,
  };
}

async function main() {
  const wallet = process.env.WALLET_PUBLIC_KEY;
  const mint = process.env.TOKEN_MINT_PUBLIC_KEY;
  const rpcUrl = process.env.RPC_URL;

  if (!wallet || !mint || !rpcUrl) {
    console.log("Missing .env values:");
    console.log("WALLET_PUBLIC_KEY");
    console.log("TOKEN_MINT_PUBLIC_KEY");
    console.log("RPC_URL");
    process.exit(1);
  }

  try {
    const result = await getAtaInfo(wallet, mint, rpcUrl);
    console.log(JSON.stringify(result, null, 2));
  } catch (error) {
    console.error("Error:", error);
  }
}

main();