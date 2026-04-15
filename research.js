const { ethers } = require("ethers");
require("dotenv").config();

async function main() {
    const provider = new ethers.JsonRpcProvider(process.env.BASE_RPC_URL);
    
    const priceFeedAddress = process.env.ACS_PRICE_FEED_ADDRESS;
    const acsTokenAddress = process.env.ACS_TOKEN_ADDRESS;

    console.log("Checking Price Feed at:", priceFeedAddress);
    const priceFeedCode = await provider.getCode(priceFeedAddress);
    console.log("Price Feed Code length:", priceFeedCode.length);

    // Try to call common Chainlink functions
    const priceFeed = new ethers.Contract(priceFeedAddress, [
        "function decimals() view returns (uint8)",
        "function description() view returns (string)",
        "function latestRoundData() view returns (uint80 roundId, int256 answer, uint256 startedAt, uint256 updatedAt, uint80 answeredInRound)",
        "function latestAnswer() view returns (int256)"
    ], provider);

    try {
        const description = await priceFeed.description();
        console.log("Description:", description);
        const decimals = await priceFeed.decimals();
        console.log("Decimals:", decimals);
        const roundData = await priceFeed.latestRoundData();
        console.log("Latest Answer:", roundData.answer.toString());
    } catch (e) {
        console.log("Failed to call common Chainlink functions, might be a different price feed type.");
        try {
            const latestAnswer = await priceFeed.latestAnswer();
            console.log("Latest Answer (via latestAnswer):", latestAnswer.toString());
        } catch (e2) {
            console.log("Could not get price from common functions.");
        }
    }

    console.log("\nChecking ACS Token at:", acsTokenAddress);
    const acsToken = new ethers.Contract(acsTokenAddress, [
        "function name() view returns (string)",
        "function symbol() view returns (string)",
        "function decimals() view returns (uint8)",
        "function totalSupply() view returns (uint256)"
    ], provider);

    try {
        const name = await acsToken.name();
        const symbol = await acsToken.symbol();
        const decimals = await acsToken.decimals();
        console.log(`Token: ${name} (${symbol}), Decimals: ${decimals}`);
    } catch (e) {
        console.log("Failed to get token info.");
    }
}

main().catch(console.error);
