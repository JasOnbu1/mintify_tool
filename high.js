const fs = require("fs");
const axios = require("axios");
const { ethers } = require("ethers");

// === Config ===
const MERKLE_PROOF_URL = "https://mintify-launchpad.nyc3.digitaloceanspaces.com/projects/hyperliquidkeys/proofs/hyperliquidkeys_phase_2_1750302195126.json";
const PRIVATE_KEYS_FILE = "privatekeys.txt";

// === Load private keys from file ===
const privateKeys = fs.readFileSync(PRIVATE_KEYS_FILE, "utf-8")
  .split("\n")
  .map(line => line.trim())
  .filter(Boolean);

// === Main ===
(async () => {
  // Fetch proof list
  const { data: merkleData } = await axios.get(MERKLE_PROOF_URL);
  const proofMap = {};
  merkleData.forEach(entry => {
    proofMap[entry.address.toLowerCase()] = entry.proof;
  });

  console.log(`🔎 Checking ${privateKeys.length} wallets...\n`);

  for (const pk of privateKeys) {
    try {
      const wallet = new ethers.Wallet(pk);
      const address = wallet.address.toLowerCase();

      if (proofMap[address]) {
        console.log(`✅ Address: ${address}`);
        console.log(`   Proof:`);
        proofMap[address].forEach((hash, i) => console.log(`     [${i}] ${hash}`));
      } else {
        console.log(`❌ Address: ${address} — Not found in Merkle proof`);
      }

      console.log("-----------------------------------------------------");
    } catch (err) {
      console.error(`🚨 Invalid key or error: ${pk.slice(0, 6)}...`, err.message);
    }
  }
})();
