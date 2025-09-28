const fs = require("fs");
const ethers = require("ethers");
const axios = require("axios");

// === Config ===
const CONTRACT_ADDRESS = "0xaD99F3A995Fa814ef5f9D765a43687B5cbF7D73a";
const ABI = [
  {
    "inputs": [
      {
        "internalType": "bytes32[]",
        "name": "merkleProof",
        "type": "bytes32[]"
      },
      {
        "internalType": "uint256",
        "name": "quantity",
        "type": "uint256"
      }
    ],
    "name": "mintPhase2",
    "outputs": [],
    "stateMutability": "payable",
    "type": "function"
  }
];
const MINT_PRICE_ETH = "0.05219206680584551"; // Adjust if needed
const MINT_QUANTITY = 2;

// === Load private keys ===
const privateKeys = fs.readFileSync("privatekeys.txt", "utf-8").split("\n").map(line => line.trim()).filter(Boolean);

// === Main ===
(async () => {
  const provider = new ethers.JsonRpcProvider(PROVIDER_URL);

  // Load Merkle proofs
  const { data: merkleData } = await axios.get("https://mintify-launchpad.nyc3.digitaloceanspaces.com/projects/hyperliquidkeys/proofs/hyperliquidkeys_phase_2_1750302195126.json");

  const proofsMap = {};
  merkleData.forEach(entry => {
    proofsMap[entry.address.toLowerCase()] = entry.proof;
  });

  for (const privateKey of privateKeys) {
    try {
      const wallet = new ethers.Wallet(privateKey, provider);
      const address = await wallet.getAddress();
      const proof = proofsMap[address.toLowerCase()];
      if (!proof) {
        console.log(`❌ No proof found for address ${address}`);
        continue;
      }

      const contract = new ethers.Contract(CONTRACT_ADDRESS, ABI, wallet);
      const tx = await contract.mintPhase2(proof, MINT_QUANTITY, {
        value: ethers.parseEther(MINT_PRICE_ETH),
      });

      console.log(`✅ Minting for ${address} sent. Tx hash: ${tx.hash}`);
      const receipt = await tx.wait();
      console.log(`🎉 Success! Minted for ${address}: ${receipt.transactionHash}`);

    } catch (error) {
      console.error(`🚨 Error for key ending in ${privateKey.slice(-6)}:`, error.message);
    }
  }
})();
