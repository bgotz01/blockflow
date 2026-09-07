"use client";

import dynamic from "next/dynamic";
import PageHeader from "../../components/PageHeader";

const MoonCycle = dynamic(() => import("../../components/MoonCycle"), { ssr: false });

export default function MoonCyclePage() {
    return (
        <div className="p-8">
            <PageHeader
                back={{ href: "/astro-cycles", label: "Astro Cycles" }}
                eyebrow="Lunation"
                title="Moon Cycles"
                subtitle="Lunar phase patterns & BTC price returns"
            />
            <MoonCycle />
        </div>
    );
}
