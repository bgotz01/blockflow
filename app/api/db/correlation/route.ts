import { NextResponse } from "next/server";
import { prisma } from "../../../lib/prisma";

export async function GET(req: Request) {
    const { searchParams } = new URL(req.url);
    const asset = (searchParams.get("asset") ?? "BTC").toUpperCase();
    const macro = (searchParams.get("macro") ?? "NDX").toUpperCase();
    const window = parseInt(searchParams.get("window") ?? "30");

    // Pull daily closes for both series
    const [cryptoRows, macroRows] = await Promise.all([
        prisma.dailyCandle.findMany({
            where: { asset },
            orderBy: { openTime: "asc" },
            select: { openTime: true, close: true },
        }),
        prisma.macroCandle.findMany({
            where: { symbol: macro },
            orderBy: { date: "asc" },
            select: { date: true, close: true },
        }),
    ]);

    // Build date-keyed maps
    const cryptoMap = new Map<string, number>(cryptoRows.map((r) => [r.openTime.toISOString().slice(0, 10), Number(r.close)]));
    const macroMap = new Map<string, number>(macroRows.map((r) => [r.date.toISOString().slice(0, 10), Number(r.close)]));

    // Intersect dates
    const dates = [...cryptoMap.keys()].filter((d) => macroMap.has(d)).sort();

    const cryptoPrices = dates.map((d) => cryptoMap.get(d)!);
    const macroPrices = dates.map((d) => macroMap.get(d)!);

    // Rolling Pearson correlation
    function rollingCorr(a: number[], b: number[], w: number): { date: string; value: number }[] {
        const result: { date: string; value: number }[] = [];
        for (let i = w - 1; i < a.length; i++) {
            const sa = a.slice(i - w + 1, i + 1);
            const sb = b.slice(i - w + 1, i + 1);
            const meanA = sa.reduce((s, v) => s + v, 0) / w;
            const meanB = sb.reduce((s, v) => s + v, 0) / w;
            let num = 0, da = 0, db = 0;
            for (let j = 0; j < w; j++) {
                const ea = sa[j] - meanA;
                const eb = sb[j] - meanB;
                num += ea * eb;
                da += ea * ea;
                db += eb * eb;
            }
            const denom = Math.sqrt(da * db);
            result.push({ date: dates[i] as string, value: denom === 0 ? 0 : num / denom });
        }
        return result;
    }

    const correlation = rollingCorr(cryptoPrices, macroPrices, window);

    return NextResponse.json({ asset, macro, window, correlation });
}
