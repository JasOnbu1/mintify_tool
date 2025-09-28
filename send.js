import { ethers } from "ethers";
import fs from "fs";

// === CONFIGURATION ===
const TARGET_ADDRESS = ""; // <- 🔴 CHANGE THIS
const GAS_BUFFER_ETH = ethers.parseEther("0.000001"); // Leave small ETH for gas

function loadPrivateKeysFromFile(path = "privatekeys.txt") {
  const raw = fs.readFileSync(path, "utf-8");
  return raw
    .split("\n")
    .map(line => line.trim())
    .filter(Boolean);
}

async function sendAllEth(privateKey, index) {
  const wallet = new ethers.Wallet(privateKey, provider);
  const address = await wallet.getAddress();
  const balance = await provider.getBalance(address);

  console.log(`\n🔁 Wallet #${index + 1}: ${address}`);
  console.log(`💰 ETH Balance: ${ethers.formatEther(balance)} ETH`);

  const sendAmount = balance > GAS_BUFFER_ETH ? balance - GAS_BUFFER_ETH : 0n;

  if (sendAmount > 0n) {
    const tx = await wallet.sendTransaction({
      to: TARGET_ADDRESS,
      value: sendAmount
    });

    console.log(`🚀 Sending ${ethers.formatEther(sendAmount)} ETH to ${TARGET_ADDRESS}`);
    console.log(`📨 Tx hash: ${tx.hash}`);
    await tx.wait();
    console.log("✅ Confirmed.");
  } else {
    console.log("⚠️ Not enough ETH to send after gas buffer.");
  }
}

async function main() {
  const privateKeys = loadPrivateKeysFromFile();

  for (let i = 0; i < privateKeys.length; i++) {
    try {
      await sendAllEth(privateKeys[i], i);
    } catch (err) {
      console.error(`❌ Error on wallet #${i + 1}:`, err.message || err);
    }
  }

  console.log("\n✅ All done.");
}

main();
