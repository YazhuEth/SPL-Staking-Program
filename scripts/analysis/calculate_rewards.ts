import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { SplStakingProgram } from "../../target/types/spl_staking_program";
import { PublicKey } from "@solana/web3.js";

/*
NOTE ON REWARD CALCULATION:

One solution to handle stake/unstake movements is to use epochs:
- Each epoch is a fixed time period (e.g., 1 day)
- If a user modifies their stake during an epoch, they get no rewards for that epoch
- This ensures we only reward "stable" stakers
- Easier to track and prevents gaming the system

Example:
Day 1: User stakes 100 tokens → Eligible for rewards
Day 2: User unstakes 50 tokens → No rewards for Day 2
Day 3: No movements → Eligible for rewards on remaining 50 tokens
*/

// Reward configuration
const REWARDS_CONFIG = {
  BASE_RATE: 0.1, // 10% APR
  EPOCH_DURATION: 24 * 60 * 60, // 1 day in seconds
};

async function analyzeStakes() {
  // Use the same setup as in tests
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);

  const program = anchor.workspace
    .SplStakingProgram as Program<SplStakingProgram>;

  // Get all stake pools
  const allPools = await program.account.stakePool.all();
  console.log(`Found ${allPools.length} stake pools`);

  for (const pool of allPools) {
    console.log("\n=== Pool Analysis ===");
    console.log("Total Staked:", pool.account.totalStaked.toString());

    // Get all user stakes
    const userStakes = await program.account.userStake.all([
      {
        memcmp: {
          offset: 8,
          bytes: pool.publicKey.toBase58(),
        },
      },
    ]);

    const now = Date.now() / 1000;
    let totalRewards = 0;

    for (const stake of userStakes) {
      // Simple reward calculation based on current amount and time
      const stakeDuration = now - Number(stake.account.initialStakeTs);
      const epochs = Math.floor(stakeDuration / REWARDS_CONFIG.EPOCH_DURATION);

      // Skip if user has moved tokens in current epoch
      const lastMovement = Math.max(
        Number(stake.account.lastStakeTs),
        Number(stake.account.lastUnstakeTs)
      );
      const isStableInCurrentEpoch =
        now - lastMovement > REWARDS_CONFIG.EPOCH_DURATION;

      const rewards = isStableInCurrentEpoch
        ? Number(stake.account.stakedAmount) *
          (REWARDS_CONFIG.BASE_RATE / 365) *
          epochs
        : 0;

      totalRewards += rewards;

      console.log(`\nUser: ${stake.account.owner.toString()}`);
      console.log(`Amount: ${stake.account.stakedAmount.toString()}`);
      console.log(`Complete Epochs: ${epochs}`);
      console.log(`Stable in Current Epoch: ${isStableInCurrentEpoch}`);
      console.log(`Rewards: ${rewards.toFixed(2)}`);
    }

    console.log("\n=== Summary ===");
    console.log(`Total Users: ${userStakes.length}`);
    console.log(`Total Rewards: ${totalRewards.toFixed(2)}`);
  }
}

// Run analysis
analyzeStakes().catch(console.error);
