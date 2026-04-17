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
    uiAmountString: string | undefined;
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

  const accountInfo = await connection.getAccountInfo(ata);

  if (!accountInfo) {
    return {
      wallet: walletAddress,
      mint: mintAddress,
      ata: ata.toBase58(),
      exists: false,
      initialized: false,
      balance: null,
    };
  }

  try {
    const tokenBalance = await connection.getTokenAccountBalance(ata);

    return {
      wallet: walletAddress,
      mint: mintAddress,
      ata: ata.toBase58(),
      exists: true,
      initialized: true,
      balance: {
        amount: tokenBalance.value.amount,
        decimals: tokenBalance.value.decimals,
        uiAmount: tokenBalance.value.uiAmount,
        uiAmountString: tokenBalance.value.uiAmountString,
      },
    };
  } catch {
    return {
      wallet: walletAddress,
      mint: mintAddress,
      ata: ata.toBase58(),
      exists: true,
      initialized: false,
      balance: null,
    };
  }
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