import { NextRequest, NextResponse } from "next/server";

// Maps Hyperliquid asset names to CoinGecko IDs for the most common assets.
// Extend this map as needed.
const CG_ID_MAP: Record<string, string> = {
    BTC: "bitcoin",
    ETH: "ethereum",
    SOL: "solana",
    BNB: "binancecoin",
    XRP: "ripple",
    DOGE: "dogecoin",
    ADA: "cardano",
    AVAX: "avalanche-2",
    LINK: "chainlink",
    DOT: "polkadot",
    UNI: "uniswap",
    LTC: "litecoin",
    BCH: "bitcoin-cash",
    NEAR: "near",
    ATOM: "cosmos",
    APT: "aptos",
    OP: "optimism",
    ARB: "arbitrum",
    SUI: "sui",
    SEI: "sei-network",
    INJ: "injective-protocol",
    TIA: "celestia",
    MATIC: "matic-network",
    POL: "matic-network",
    FTM: "fantom",
    S: "sonic-3",
    AAVE: "aave",
    MKR: "maker",
    SNX: "havven",
    CRV: "curve-dao-token",
    LDO: "lido-dao",
    PEPE: "pepe",
    WIF: "dogwifcoin",
    BONK: "bonk",
    FLOKI: "floki",
    SHIB: "shiba-inu",
    TON: "the-open-network",
    TRX: "tron",
    XLM: "stellar",
    ALGO: "algorand",
    FIL: "filecoin",
    ICP: "internet-computer",
    HBAR: "hedera-hashgraph",
    VET: "vechain",
    EOS: "eos",
    SAND: "the-sandbox",
    MANA: "decentraland",
    AXS: "axie-infinity",
    GALA: "gala",
    IMX: "immutable-x",
    BLUR: "blur",
    GMX: "gmx",
    DYDX: "dydx",
    PENDLE: "pendle",
    JTO: "jito-governance-token",
    PYTH: "pyth-network",
    W: "wormhole",
    ENA: "ethena",
    EIGEN: "eigenlayer",
    MOVE: "movement",
    TRUMP: "official-trump",
    MELANIA: "melania-meme",
    HYPE: "hyperliquid",
    ZEC: "zcash",
    WLD: "worldcoin-wld",
};

export type SupplyData = {
    symbol: string;
    circulatingSupply: number | null;
    totalSupply: number | null;
    marketCap: number | null;
};

export async function GET(req: NextRequest) {
    const { searchParams } = new URL(req.url);
    const symbolsParam = searchParams.get("symbols");
    if (!symbolsParam) {
        return NextResponse.json({ error: "symbols query param required" }, { status: 400 });
    }

    const symbols = symbolsParam.split(",").map((s) => s.trim().toUpperCase());
    const cgIds = symbols
        .map((s) => ({ symbol: s, id: CG_ID_MAP[s] }))
        .filter((x) => x.id != null);

    if (cgIds.length === 0) {
        return NextResponse.json([]);
    }

    const ids = cgIds.map((x) => x.id).join(",");
    const url = `https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${ids}&per_page=250&sparkline=false`;

    try {
        const res = await fetch(url, {
            headers: { Accept: "application/json" },
            next: { revalidate: 300 }, // cache for 5 minutes
        });

        if (!res.ok) {
            return NextResponse.json({ error: `CoinGecko error: ${res.status}` }, { status: 502 });
        }

        const data: {
            id: string;
            symbol: string;
            circulating_supply: number | null;
            total_supply: number | null;
            market_cap: number | null;
        }[] = await res.json();

        // Build a lookup by CoinGecko id
        const byId: Record<string, typeof data[number]> = {};
        for (const coin of data) byId[coin.id] = coin;

        const result: SupplyData[] = cgIds.map(({ symbol, id }) => {
            const coin = byId[id];
            return {
                symbol,
                circulatingSupply: coin?.circulating_supply ?? null,
                totalSupply: coin?.total_supply ?? null,
                marketCap: coin?.market_cap ?? null,
            };
        });

        return NextResponse.json(result);
    } catch (err) {
        return NextResponse.json({ error: String(err) }, { status: 500 });
    }
}
