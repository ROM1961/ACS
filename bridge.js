const { ethers } = require("ethers");
const axios = require("axios");
require("dotenv").config();

async function main() {
    const provider = new ethers.JsonRpcProvider(process.env.BASE_RPC_URL);
    
    // Check if Private Key is set
    if (!process.env.PRIVATE_KEY || process.env.PRIVATE_KEY === "YOUR_PRIVATE_KEY") {
        console.error("ERROR: PRIVATE_KEY is not set in .env file. Please update it.");
        return;
    }

    const wallet = new ethers.Wallet(process.env.PRIVATE_KEY, provider);

    const acsTokenAddress = process.env.ACS_TOKEN_ADDRESS;
    const priceFeedAddress = process.env.ACS_PRICE_FEED_ADDRESS;
    const solanaRecipient = process.env.SOLANA_RECIPIENT;
    const amountACS = "30000"; // 30,000 ACS

    console.log(`\n--- Bridge Transaction Initialization ---`);
    console.log(`Source: Base Mainnet (${acsTokenAddress})`);
    console.log(`Destination: Solana Mainnet (${solanaRecipient})`);
    console.log(`Amount: ${amountACS} ACS`);

    // 1. Check Price Feed (ACS/USDC)
    const priceFeed = new ethers.Contract(priceFeedAddress, [
        "function latestRoundData() view returns (uint80 roundId, int256 answer, uint256 startedAt, uint256 updatedAt, uint80 answeredInRound)"
    ], provider);
    
    let currentPrice = 0;
    try {
        const roundData = await priceFeed.latestRoundData();
        currentPrice = Number(roundData.answer) / 1e8;
        console.log(`Current ACS/USDC Price: $${currentPrice}`);
        console.log(`Total Value: $${(currentPrice * parseFloat(amountACS)).toFixed(2)}`);
    } catch (e) {
        console.error("Failed to fetch price from feed:", e.message);
    }

    // 2. deBridge DLN API Parameters
    // API: https://docs.debridge.finance/api-reference/dln/create-order
    const srcChainId = "8453"; // Base
    const dstChainId = "7565164"; // Solana
    const srcTokenAddress = acsTokenAddress;
    const dstTokenAddress = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v"; // USDC on Solana (Target value)
    const amountInWei = ethers.parseUnits(amountACS, 18).toString();

    const apiUrl = "https://dln.debridge.finance/v1.0/dln/order/create-tx";
    const params = {
        srcChainId: srcChainId,
        srcChainTokenIn: srcTokenAddress,
        srcChainTokenInAmount: amountInWei,
        dstChainId: dstChainId,
        dstChainTokenOut: dstTokenAddress,
        dstChainTokenOutAmount: "auto", // Let DLN calculate best output
        dstChainTokenOutRecipient: solanaRecipient,
        senderAddress: wallet.address,
        srcChainOrderAuthorityAddress: wallet.address,
        dstChainOrderAuthorityAddress: solanaRecipient,
        affiliateFeePercent: "0",
        additionalVerificationRequired: "false"
    };

    console.log("\n--- Fetching DLN Order from deBridge API ---");
    try {
        const response = await axios.get(apiUrl, { params });
        const txData = response.data;

        if (!txData.tx) {
            console.error("Invalid response from deBridge API:", txData);
            return;
        }

        const dlnRouter = txData.tx.to;
        console.log(`DLN Router: ${dlnRouter}`);

        // 3. Approval
        const acsToken = new ethers.Contract(acsTokenAddress, [
            "function approve(address spender, uint256 amount) public returns (bool)",
            "function allowance(address owner, address spender) view returns (uint256)"
        ], wallet);

        console.log("Checking allowance...");
        const allowance = await acsToken.allowance(wallet.address, dlnRouter);
        if (allowance < BigInt(amountInWei)) {
            console.log(`Approving ${dlnRouter} to spend ACS...`);
            const approveTx = await acsToken.approve(dlnRouter, amountInWei);
            console.log(`Approval TX: ${approveTx.hash}`);
            await approveTx.wait();
            console.log("Approval confirmed.");
        } else {
            console.log("Allowance sufficient.");
        }

        // 4. Send Bridge Transaction
        console.log("\n--- Sending Bridge Transaction ---");

        // Always fetch the current nonce from the network to avoid stale nonce errors
        const currentNonce = await provider.getTransactionCount(wallet.address, "pending");
        console.log(`Using nonce: ${currentNonce}`);

        const tx = {
            to: txData.tx.to,
            data: txData.tx.data,
            value: txData.tx.value || "0",
            nonce: currentNonce,
        };

        // Estimate gas
        try {
            const gasEstimate = await wallet.estimateGas(tx);
            tx.gasLimit = (gasEstimate * 120n) / 100n; // 20% buffer
        } catch (e) {
            console.warn("Gas estimation failed, using default limit.");
            tx.gasLimit = 600000n;
        }

        const txResponse = await wallet.sendTransaction(tx);
        console.log(`Bridge Transaction Hash: ${txResponse.hash}`);
        console.log(`View on BaseScan: https://basescan.org/tx/${txResponse.hash}`);
        
        const receipt = await txResponse.wait();
        console.log(`\nSUCCESS: Transaction confirmed in block ${receipt.blockNumber}`);
        console.log(`30,000 ACS bridging initiated to Solana address ${solanaRecipient}`);

    } catch (error) {
        if (error.response) {
            console.error("API Error:", error.response.data);
        } else {
            console.error("Execution Error:", error.message);
        }
    }
}

main().catch(console.error);
