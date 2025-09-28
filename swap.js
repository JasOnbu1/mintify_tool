import { ethers } from "ethers";
import axios from "axios";
import fs from "fs";

// === Constants ===
const provider = new ethers.JsonRpcProvider("https://mainnet.base.org");
const USDC_ADDRESS = "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913";
const SPENDER_CONTRACT = "0xaaaaaaae92cc1ceef79a038017889fdd26d23d4d";
const RELAY_API = "https://api.relay.link/quote";
const ETH_SWAP_AMOUNT = ethers.parseEther("0.041");
const GAS_BUFFER_ETH = ethers.parseEther("0.000001"); // gas buffer

function loadPrivateKeysFromFile(path = "privatekeys.txt") {
  const raw = fs.readFileSync(path, "utf-8");
  return raw
    .split("\n")
    .map(line => line.trim())
    .filter(Boolean);
}

async function getQuote({ user, fromToken, toToken, amount }) {
  const payload = {
    user,
    destinationCurrency: toToken,
    destinationChainId: 8453,
    originCurrency: fromToken,
    originChainId: 8453,
    amount: amount.toString(),
    recipient: user,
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

  const res = await axios.post(RELAY_API, payload, { headers });
  const step = res.data.steps.find(s => s.id === "swap" && s.kind === "transaction");
  return step.items[0].data;
}

async function sendTx(wallet, txData) {
  const tx = {
    to: txData.to,
    data: txData.data,
    value: ethers.toBigInt(txData.value),
    gasLimit: ethers.toBigInt(txData.gas),
    maxFeePerGas: ethers.toBigInt(txData.maxFeePerGas),
    maxPriorityFeePerGas: ethers.toBigInt(txData.maxPriorityFeePerGas),
    chainId: txData.chainId,
  };

  const sent = await wallet.sendTransaction(tx);
  console.log("📨 Sent tx:", sent.hash);
  await sent.wait();
  console.log("✅ Confirmed.");
}

async function sendAllEthToNext(wallet, toAddress) {
  const balance = await provider.getBalance(await wallet.getAddress());
  const sendAmount = balance - GAS_BUFFER_ETH;

  if (sendAmount > 0) {
    const tx = await wallet.sendTransaction({
      to: toAddress,
      value: sendAmount,
    });
    console.log(`🚚 Sending ${ethers.formatEther(sendAmount)} ETH to next wallet: ${toAddress}`);
    await tx.wait();
    console.log("✅ ETH forwarded");
  } else {
    console.log("⚠️ Not enough ETH to forward after gas buffer.");
  }
}

async function processWallet(privateKey, index, nextAddress) {
  const wallet = new ethers.Wallet(privateKey, provider);
  const address = await wallet.getAddress();
  console.log(`\n🔁 Wallet #${index + 1}: ${address}`);

  const usdc = new ethers.Contract(USDC_ADDRESS, [
    "function balanceOf(address) view returns (uint256)",
    "function approve(address spender, uint256 amount) returns (bool)"
  ], wallet);

  // 1. Swap 0.045 ETH → USDC
  const ethToUsdc = await getQuote({
    user: address,
    fromToken: "0x0000000000000000000000000000000000000000",
    toToken: USDC_ADDRESS,
    amount: ETH_SWAP_AMOUNT
  });
  await sendTx(wallet, ethToUsdc);

  // 2. Get USDC balance
  const usdcBalance = await usdc.balanceOf(address);
  console.log(`💰 USDC Balance: ${ethers.formatUnits(usdcBalance, 6)} USDC`);

  if (usdcBalance === 0n) {
    console.warn("⚠️ No USDC to swap back.");
  } else {
    // 3. Approve
    const approval = await usdc.approve(SPENDER_CONTRACT, ethers.MaxUint256);
    await approval.wait();
    console.log("✅ Approved USDC spend");

    // 4. Swap USDC → ETH
    const usdcToEth = await getQuote({
      user: address,
      fromToken: USDC_ADDRESS,
      toToken: "0x0000000000000000000000000000000000000000",
      amount: usdcBalance
    });
    await sendTx(wallet, usdcToEth);
  }

  // 5. Send remaining ETH to next wallet
  if (nextAddress) {
    await sendAllEthToNext(wallet, nextAddress);
  }
}

async function main() {
  const privateKeys = loadPrivateKeysFromFile();

  for (let i = 0; i < privateKeys.length; i++) {
    const currentKey = privateKeys[i];
    const nextKey = privateKeys[i + 1];
    const nextAddress = nextKey ? new ethers.Wallet(nextKey).address : null;

    try {
      await processWallet(currentKey, i, nextAddress);
    } catch (err) {
      console.error(`❌ Error for wallet #${i + 1}:`, err.message || err);
    }
  }

  console.log("\n✅ Done with all wallets.");
}

main();
