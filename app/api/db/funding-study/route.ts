import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import {
    buildSeries, eventStudy, tierStudy, DEFAULT_TIERS,
    type DailyClose, type DailyFunding, type Direction, type SampleMode,
    type StudyPoint, type Tier,
} from "@/app/lib/funding";

const DEFAULT_HORIZONS = [1, 3, 5, 10, 20, 30];

async function loadAsset(asset: string): Promise<{ funding: DailyFunding[]; closes: DailyClose[] }> {
    const [funding, closes] = await Promise.all([
        prisma.$queryRaw<DailyFunding[]>`
            SELECT date_trunc('day', time)::date::text AS date,
                   SUM(funding_rate)::float8            AS rate,
                   COUNT(*)::int                        AS hours
            FROM funding_history
            WHERE asset = ${asset}
            GROUP BY 1 ORDER BY 1 ASC
        `,
        prisma.$queryRaw<DailyClose[]>`
            SELECT open_time::date::text AS date, close::float8 AS close
            FROM daily_candles
            WHERE asset = ${asset}
            ORDER BY open_time ASC
        `,
    ]);
    return { funding, closes };
}

export async function GET(req: NextRequest) {
    const q = req.nextUrl.searchParams;

    const asset = (q.get("asset") ?? "BTC").toUpperCase();
    const maDays = Math.max(1, Math.min(200, Number(q.get("ma") ?? 10)));
    const direction = (q.get("dir") === "above" ? "above" : "below") as Direction;
    const threshold = Number(q.get("threshold") ?? 0);
    const mode = (q.get("mode") === "all" ? "all" : "episode") as SampleMode;
    const horizons = (q.get("horizons")?.split(",").map(Number).filter((n) => n > 0 && n <= 365)
        ?? DEFAULT_HORIZONS);
    const tiers: Tier[] = q.get("tiers")
        ? (JSON.parse(q.get("tiers")!) as Tier[])
        : DEFAULT_TIERS;

    try {
        let assets: string[];
        if (asset === "ALL") {
            const rows = await prisma.$queryRaw<{ asset: string }[]>`
                SELECT DISTINCT asset FROM funding_history ORDER BY asset ASC
            `;
            assets = rows.map((r) => r.asset);
        } else {
            assets = [asset];
        }

        const points: StudyPoint[] = [];
        for (const a of assets) {
            const { funding, closes } = await loadAsset(a);
            points.push(...buildSeries(a, funding, closes, maDays, horizons));
        }

        return NextResponse.json({
            assets,
            maDays,
            direction,
            threshold,
            mode,
            horizons,
            totalDays: points.length,
            range: points.length
                ? { from: points.map((p) => p.date).sort()[0], to: points.map((p) => p.date).sort().at(-1) }
                : null,
            tiers: tierStudy(points, horizons, tiers),
            event: eventStudy(points, horizons, direction, threshold, mode),
        });
    } catch (e) {
        console.error("[funding-study]", e);
        return NextResponse.json({ error: String(e) }, { status: 500 });
    }
}
