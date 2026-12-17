import { downloadLeaderboardRows } from "@/app/lib/hlWallets";
import { prisma } from "@/app/lib/prisma";
import type { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";

export const maxDuration = 300;

const CRON_SECRET = process.env.CRON_SECRET;
const MIN_ACCOUNT_VALUE = 1_000_000;
const CHUNK = 2000;

// Downloads the ~40MB Hyperliquid leaderboard once and stores today's snapshot
// of every wallet with >= $1M. Safe to re-run: same-day rows are replaced.
export async function GET(req: NextRequest) {
    if (CRON_SECRET) {
        const auth = req.headers.get("authorization");
        if (auth !== `Bearer ${CRON_SECRET}`) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }
    }

    try {
        const raw = await downloadLeaderboardRows();
        const snapshotDate = new Date(new Date().toISOString().slice(0, 10));

        const data: Prisma.WalletLeaderboardCreateManyInput[] = [];
        for (const r of raw) {
            const accountValue = parseFloat(r.accountValue);
            if (!(accountValue >= MIN_ACCOUNT_VALUE)) continue;
            const w = Object.fromEntries(r.windowPerformances);
            const get = (k: string) => ({
                pnl: parseFloat(w[k]?.pnl ?? "0"),
                roi: parseFloat(w[k]?.roi ?? "0"),
                vlm: parseFloat(w[k]?.vlm ?? "0"),
            });
            const d = get("day"), wk = get("week"), m = get("month"), a = get("allTime");
            data.push({
                snapshotDate,
                address: r.ethAddress.toLowerCase(),
                displayName: r.displayName,
                accountValue,
                dayPnl: d.pnl, dayRoi: d.roi, dayVlm: d.vlm,
                weekPnl: wk.pnl, weekRoi: wk.roi, weekVlm: wk.vlm,
                monthPnl: m.pnl, monthRoi: m.roi, monthVlm: m.vlm,
                allTimePnl: a.pnl, allTimeRoi: a.roi, allTimeVlm: a.vlm,
            });
        }

        // Replace today's snapshot atomically so a re-run never leaves a partial day
        await prisma.$transaction(
            async (tx) => {
                await tx.walletLeaderboard.deleteMany({ where: { snapshotDate } });
                for (let i = 0; i < data.length; i += CHUNK) {
                    await tx.walletLeaderboard.createMany({ data: data.slice(i, i + CHUNK) });
                }
                // Extend the equity history with today's point for each tracked wallet
                await tx.walletEquityDaily.deleteMany({ where: { date: snapshotDate } });
                const equity = data.map((d) => ({
                    address: d.address,
                    date: snapshotDate,
                    accountValue: d.accountValue,
                    cumPnl: d.allTimePnl,
                }));
                for (let i = 0; i < equity.length; i += CHUNK) {
                    await tx.walletEquityDaily.createMany({ data: equity.slice(i, i + CHUNK) });
                }
            },
            { timeout: 120_000, maxWait: 30_000 },
        );

        return NextResponse.json({
            ok: true,
            snapshotDate: snapshotDate.toISOString().slice(0, 10),
            downloaded: raw.length,
            saved: data.length,
        });
    } catch (err) {
        return NextResponse.json({ error: String(err) }, { status: 500 });
    }
}
