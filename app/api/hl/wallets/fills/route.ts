import { getWalletFills, isAddress, mapLimit } from "@/app/lib/hlWallets";
import { NextRequest, NextResponse } from "next/server";

const cache = new Map<string, { at: number; body: unknown }>();
const TTL = 20_000;

export async function GET(req: NextRequest) {
    const sp = req.nextUrl.searchParams;
    const addresses = (sp.get("addresses") ?? "")
        .split(",")
        .map((a) => a.trim().toLowerCase())
        .filter(isAddress)
        .slice(0, 40);
    if (addresses.length === 0) return NextResponse.json({ error: "addresses required" }, { status: 400 });

    const hours = Math.min(Math.max(parseFloat(sp.get("hours") ?? "6") || 6, 0.25), 72);
    const key = `${[...addresses].sort().join(",")}|${hours}`;
    const hit = cache.get(key);
    if (hit && Date.now() - hit.at < TTL) return NextResponse.json(hit.body);

    try {
        const since = Date.now() - hours * 3_600_000;
        const lists = await mapLimit(addresses, 5, (a) => getWalletFills(a, since));
        const fills = lists
            .flatMap((l) => l ?? [])
            .sort((a, b) => b.time - a.time)
            .slice(0, 300);
        cache.set(key, { at: Date.now(), body: fills });
        return NextResponse.json(fills);
    } catch (err) {
        return NextResponse.json({ error: String(err) }, { status: 500 });
    }
}
