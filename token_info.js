const { ethers } = require("ethers");
require("dotenv").config();

async function main() {
    const provider = new ethers.JsonRpcProvider(process.env.BASE_RPC_URL);
    const acsTokenAddress = process.env.ACS_TOKEN_ADDRESS;
    const priceFeedAddress = process.env.ACS_PRICE_FEED_ADDRESS;

    console.log(`\n--- ACS Token & Price Feed Info ---`);
    console.log(`Token Address: ${acsTokenAddress}`);
    console.log(`Price Feed: ${priceFeedAddress}`);

    // 1. ACS Token Info
    const acsToken = new ethers.Contract(acsTokenAddress, [
        "function name() view returns (string)",
        "function symbol() view returns (string)",
        "function decimals() view returns (uint8)",
        "function totalSupply() view returns (uint256)"
    ], provider);

    try {
        const [name, symbol, decimals] = await Promise.all([
            acsToken.name(),
            acsToken.symbol(),
            acsToken.decimals()
        ]);
        console.log(`\nToken Info: ${name} (${symbol})`);
        console.log(`Decimals: ${decimals}`);
    } catch (e) {
        console.error("Error fetching token info:", e.message);
    }

    // 2. ACS Price Feed
    const priceFeed = new ethers.Contract(priceFeedAddress, [
        "function decimals() view returns (uint8)",
        "function description() view returns (string)",
        "function latestRoundData() view returns (uint80 roundId, int256 answer, uint256 startedAt, uint256 updatedAt, uint80 answeredInRound)"
    ], provider);

    try {
        const [description, priceDecimals, roundData] = await Promise.all([
            priceFeed.description(),
            priceFeed.decimals(),
            priceFeed.latestRoundData()
        ]);

        const price = Number(roundData.answer) / (10 ** Number(priceDecimals));
        console.log(`\nPrice Feed: ${description}`);
        console.log(`Current Price: $${price.toFixed(4)}`);
        console.log(`Last Updated: ${new Date(Number(roundData.updatedAt) * 1000).toLocaleString()}`);
        
        const value30k = price * 30000;
        console.log(`\nValue of 30,000 ACS: $${value30k.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
    } catch (e) {
        console.error("Error fetching price feed info:", e.message);
    }
}

main().catch(console.error);
