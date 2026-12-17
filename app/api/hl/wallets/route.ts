import {
    getHistoryRange,
    getTopWallets,
    getTopWalletsAsOf,
    getWalletPositions,
    mapLimit,
    type SortKey,
    type Window,
} from "@/app/lib/hlWallets";
import { NextRequest, NextResponse } from "next/server";

const WINDOWS: Window[] = ["day", "week", "month", "d60", "d90", "ytd", "allTime"];

// Short server cache so several open tabs don't multiply upstream calls.
const cache = new Map<string, { at: number; body: unknown }>();
const TTL = 20_000;

export async function GET(req: NextRequest) {
    const sp = req.nextUrl.searchParams;
    const win = (WINDOWS.includes(sp.get("window") as Window) ? sp.get("window") : "week") as Window;
    const sort = (sp.get("sort") === "roi" ? "roi" : "pnl") as SortKey;
    const limit = Math.min(Math.max(parseInt(sp.get("limit") ?? "20") || 20, 1), 50);
    const minAccountValue = Math.max(parseFloat(sp.get("minValue") ?? "1000000") || 0, 1_000_000);
    const maxParam = parseFloat(sp.get("maxValue") ?? "");
    const maxAccountValue = maxParam > minAccountValue ? maxParam : undefined;

    const activeOnly = sp.get("active") !== "0"; // active = traded in the window; "0" also includes idle wallets

    const asOfParam = sp.get("asOf");
    const asOf = asOfParam && /^\d{4}-\d{2}-\d{2}$/.test(asOfParam) ? asOfParam : null;

    const key = `${win}|${sort}|${limit}|${minAccountValue}|${maxAccountValue ?? ""}|${activeOnly}|${asOf}`;
    const hit = cache.get(key);
    if (hit && Date.now() - hit.at < TTL) return NextResponse.json(hit.body);

    try {
        if (asOf) {
            // Historical view: rebuilt from saved equity curves. Positions can't be
            // reconstructed for a past date, so none are returned.
            const { rows, total } = await getTopWalletsAsOf({ window: win, sort, limit, minAccountValue, maxAccountValue, activeOnly, asOf });
            const body = {
                source: "history",
                snapshotDate: asOf,
                total,
                range: await getHistoryRange(),
                wallets: rows.map((w) => ({ ...w, positions: [], failed: false })),
            };
            cache.set(key, { at: Date.now(), body });
            return NextResponse.json(body);
        }
        const { rows: top, total, source, snapshotDate } = await getTopWallets({ window: win, sort, limit, minAccountValue, maxAccountValue, activeOnly });
        const positions = await mapLimit(top, 6, (w) => getWalletPositions(w.address));
        const body = {
            source,
            snapshotDate,
            total,
            range: await getHistoryRange().catch(() => null),
            wallets: top.map((w, i) => ({ ...w, positions: positions[i] ?? [], failed: positions[i] === null })),
        };
        cache.set(key, { at: Date.now(), body });
        return NextResponse.json(body);
    } catch (err) {
        return NextResponse.json({ error: String(err) }, { status: 500 });
    }
}
