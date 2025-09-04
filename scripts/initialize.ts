import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { SplStakingProgram } from "../target/types/spl_staking_program";
import { PublicKey, SystemProgram, SYSVAR_RENT_PUBKEY } from "@solana/web3.js";
import { TOKEN_PROGRAM_ID, createMint } from "@solana/spl-token";

async function main() {
  // Configure the client
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);

  const program = anchor.workspace
    .SplStakingProgram as Program<SplStakingProgram>;

  // Create a new SPL token for testing
  console.log("Creating new token mint...");
  const tokenMint = await createMint(
    provider.connection,
    (provider.wallet as anchor.Wallet).payer,
    provider.wallet.publicKey,
    null,
    9 // 9 decimals like most SPL tokens
  );
  console.log("Token mint created:", tokenMint.toString());

  // Calculate PDA for stake pool
  const [stakePool, poolBump] = PublicKey.findProgramAddressSync(
    [Buffer.from("stake_pool"), tokenMint.toBuffer()],
    program.programId
  );

  // Calculate PDA for stake vault
  const [stakeVault] = PublicKey.findProgramAddressSync(
    [Buffer.from("stake_vault"), stakePool.toBuffer()],
    program.programId
  );

  console.log("Initializing staking pool with parameters:");
  console.log("Program ID:", program.programId.toString());
  console.log("Token Mint:", tokenMint.toString());
  console.log("Stake Pool:", stakePool.toString());
  console.log("Stake Vault:", stakeVault.toString());

  try {
    const tx = await program.methods
      .initializePool(poolBump)
      .accounts({
        authority: provider.wallet.publicKey,
        stakeTokenMint: tokenMint,
        // @ts-ignore
        stakePool: stakePool,
        stakeTokenVault: stakeVault,
        systemProgram: SystemProgram.programId,
        tokenProgram: TOKEN_PROGRAM_ID,
        rent: SYSVAR_RENT_PUBKEY,
      })
      .rpc();

    console.log("Staking pool initialized successfully!");
    console.log("Transaction signature:", tx);

    // Fetch and display pool info
    const poolAccount = await program.account.stakePool.fetch(stakePool);
    console.log("\nPool Information:");
    console.log("Authority:", poolAccount.authority.toString());
    console.log("Token Mint:", poolAccount.stakeTokenMint.toString());
    console.log("Token Vault:", poolAccount.stakeTokenVault.toString());
    console.log("Total Staked:", poolAccount.totalStaked.toString());
    console.log("Total Stakers:", poolAccount.totalStakers.toString());
  } catch (error) {
    console.error("Error initializing staking pool:", error);
  }
}

main().catch(console.error);
