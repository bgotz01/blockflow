const HL_API = "https://api.hyperliquid.xyz/info";

async function hlPost<T>(body: object): Promise<T> {
    const res = await fetch(HL_API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        next: { revalidate: 5 },
    });
    if (!res.ok) throw new Error(`Hyperliquid API error: ${res.status}`);
    return res.json();
}

export type AssetMeta = {
    name: string;
    szDecimals: number;
};

export type AssetCtx = {
    funding: string;
    openInterest: string;
    prevDayPx: string;
    dayNtlVlm: string;
    premium: string | null;
    oraclePx: string;
    markPx: string;
    midPx: string | null;
    impactPxs: [string, string] | null;
};

export type MarketData = {
    name: string;
    markPx: string;
    midPx: string | null;
    prevDayPx: string;
    change24h: number;
    openInterest: string;
    volume24h: string;
    funding: string;
    circulatingSupply?: number | null;
    marketCap?: number | null;
};

function parseMarkets(meta: { universe: AssetMeta[] }, ctxs: AssetCtx[]): MarketData[] {
    return meta.universe.map((asset, i) => {
        const ctx = ctxs[i];
        const mark = parseFloat(ctx.markPx);
        const prev = parseFloat(ctx.prevDayPx);
        const change24h = prev > 0 ? ((mark - prev) / prev) * 100 : 0;
        return {
            name: asset.name,
            markPx: ctx.markPx,
            midPx: ctx.midPx,
            prevDayPx: ctx.prevDayPx,
            change24h,
            openInterest: ctx.openInterest,
            volume24h: ctx.dayNtlVlm,
            funding: ctx.funding,
        };
    });
}

export async function getMarkets(): Promise<MarketData[]> {
    const [meta, ctxs]: [{ universe: AssetMeta[] }, AssetCtx[]] =
        await hlPost({ type: "metaAndAssetCtxs" });
    return parseMarkets(meta, ctxs);
}

export async function getTradFiMarkets(): Promise<MarketData[]> {
    const [meta, ctxs]: [{ universe: AssetMeta[] }, AssetCtx[]] =
        await hlPost({ type: "metaAndAssetCtxs", dex: "xyz" });
    return parseMarkets(meta, ctxs);
}

export async function getAllMids(): Promise<Record<string, string>> {
    return hlPost({ type: "allMids" });
}

export type Candle = {
    t: number; // open time ms
    T: number; // close time ms
    o: string;
    h: string;
    c: string;
    l: string;
    v: string;
    n: number;
};

export type Interval = "1m" | "5m" | "15m" | "30m" | "1h" | "4h" | "1d";

export async function getCandles(
    coin: string,
    interval: Interval,
    startTime: number,
    endTime: number
): Promise<Candle[]> {
    return hlPost({ type: "candleSnapshot", req: { coin, interval, startTime, endTime } });
}

export type FundingEntry = {
    coin: string;
    fundingRate: string;
    premium: string;
    time: number; // ms timestamp
};

export async function getFundingHistory(
    coin: string,
    startTime: number,
    endTime?: number
): Promise<FundingEntry[]> {
    const body: Record<string, unknown> = { type: "fundingHistory", coin, startTime };
    if (endTime !== undefined) body.endTime = endTime;
    return hlPost(body);
}
