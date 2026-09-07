"use client";

import dynamic from "next/dynamic";
import PageHeader from "../../components/PageHeader";

const EclipseBacktest = dynamic(() => import("../../components/EclipseBacktest"), { ssr: false });

export default function EclipsesPage() {
    return (
        <div className="p-8">
            <PageHeader
                back={{ href: "/astro-cycles", label: "Astro Cycles" }}
                eyebrow="Syzygy"
                title="Eclipses"
                subtitle="Solar & lunar eclipse backtests · BTC price returns"
            />
            <EclipseBacktest />
        </div>
    );
}
