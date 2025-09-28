import { ethers } from "ethers";
import axios from "axios";
import dotenv from "dotenv";

dotenv.config();

// Constants
const WALLET_ADDRESS = "0x9E63f1708d61aCb62D743F8C7cB90d95616fF641";
const USDC_ADDRESS = "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913";
const SPENDER_CONTRACT = "0xaaaaaaae92cc1ceef79a038017889fdd26d23d4d"; // swap contract
const RELAY_API = "https://api.relay.link/quote";

const wallet = new ethers.Wallet(process.env.PRIVATE_KEY, provider);
const usdc = new ethers.Contract(USDC_ADDRESS, [
  "function balanceOf(address) view returns (uint256)",
  "function approve(address spender, uint256 amount) returns (bool)"
], wallet);

async function getUsdcBalance() {
  const balance = await usdc.balanceOf(WALLET_ADDRESS);
  console.log(`🔍 USDC Balance: ${ethers.formatUnits(balance, 6)} USDC`);
  return balance;
}

async function approveUsdc(spender, amount) {
  const tx = await usdc.approve(spender, amount);
  console.log("🔐 Approving USDC spend...");
  await tx.wait();
  console.log("✅ Approved.");
}

async function getSwapData(usdcAmount) {
  const payload = {
    user: WALLET_ADDRESS,
    destinationCurrency: "0x0000000000000000000000000000000000000000", // ETH
    destinationChainId: 8453,
    originCurrency: USDC_ADDRESS,
    originChainId: 8453,
    amount: usdcAmount.toString(),
    recipient: WALLET_ADDRESS,
    tradeType: "EXACT_INPUT",
    referrer: "mintify.xyz",
    appFees: [
      {
        fee: 25,
        recipient: "0x6d2C95B8E5B54ad3657E9D390ABb376B77807Fe1"
      }
    ]
  };

  const headers = {
    "accept": "application/json, text/plain, */*",
    "content-type": "application/json",
    "origin": "https://mintify.xyz",
    "user-agent": "Mozilla/5.0"
  };

  const response = await axios.post(RELAY_API, payload, { headers });
  const step = response.data.steps.find(s => s.id === "swap" && s.kind === "transaction");
  return step.items[0].data;
}

async function sendTransaction(txData) {
  const tx = {
    to: txData.to,
    data: txData.data,
    value: ethers.toBigInt(txData.value),
    gasLimit: ethers.toBigInt(txData.gas),
    maxFeePerGas: ethers.toBigInt(txData.maxFeePerGas),
    maxPriorityFeePerGas: ethers.toBigInt(txData.maxPriorityFeePerGas),
    chainId: txData.chainId,
  };

  console.log("🚀 Sending swap transaction...");
  const sentTx = await wallet.sendTransaction(tx);
  console.log("📨 Tx hash:", sentTx.hash);
  await sentTx.wait();
  console.log("✅ Swap complete!");
}

(async () => {
  try {
    const balance = await getUsdcBalance();
    if (balance === 0n) {
      console.error("❌ No USDC to swap.");
      return;
    }

    await approveUsdc(SPENDER_CONTRACT, ethers.MaxUint256); // infinite approval
    const txData = await getSwapData(balance);
    await sendTransaction(txData);
  } catch (err) {
    console.error("💥 Error:", err);
  }
})();
