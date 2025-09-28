import axios from "axios";
import { ethers } from "ethers";
import dotenv from "dotenv";

dotenv.config();

const WALLET_ADDRESS = "0x9E63f1708d61aCb62D743F8C7cB90d95616fF641";
const USDC_ADDRESS = "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913"; // destination token on Base
const RELAY_URL = "https://api.relay.link/quote";

async function fetchSwapQuote() {
  const payload = {
    user: WALLET_ADDRESS,
    destinationCurrency: USDC_ADDRESS,
    destinationChainId: 8453,
    originCurrency: "0x0000000000000000000000000000000000000000", // ETH
    originChainId: 8453,
    amount: "45000000000000000", // 0.045 ETH in wei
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

  const response = await axios.post(RELAY_URL, payload, { headers });

  const step = response.data.steps.find(s => s.kind === "transaction");
  const item = step.items[0];

  return item.data;
}

async function sendSwapTransaction(txData) {
  const wallet = new ethers.Wallet(process.env.PRIVATE_KEY, provider);

  const tx = {
    to: txData.to,
    data: txData.data,
    value: ethers.toBigInt(txData.value),
    gasLimit: ethers.toBigInt(txData.gas),
    maxFeePerGas: ethers.toBigInt(txData.maxFeePerGas),
    maxPriorityFeePerGas: ethers.toBigInt(txData.maxPriorityFeePerGas),
    chainId: txData.chainId,
  };

  console.log("🔁 Sending transaction...");
  const sent = await wallet.sendTransaction(tx);
  console.log("📨 Tx hash:", sent.hash);
  const receipt = await sent.wait();
  console.log("✅ Confirmed in block", receipt.blockNumber);
}

(async () => {
  try {
    const txData = await fetchSwapQuote();
    await sendSwapTransaction(txData);
  } catch (err) {
    console.error("❌ Error:", err.message);
  }
})();
