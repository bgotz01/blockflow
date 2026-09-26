"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import FundingStudy from "../components/FundingStudy";
import VolumeStudy from "../components/VolumeStudy";

function Section({
    title,
    subtitle,
    defaultOpen = true,
    children,
}: {
    title: string;
    subtitle?: string;
    defaultOpen?: boolean;
    children: React.ReactNode;
}) {
    const [open, setOpen] = useState(defaultOpen);

    return (
        <div className="space-y-0">
            <button
                onClick={() => setOpen((v) => !v)}
                className="w-full flex items-center gap-3 py-3 group text-left"
            >
                <svg
                    width="12"
                    height="12"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="var(--gold)"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className={`shrink-0 transition-transform duration-200 ${open ? "rotate-90" : ""}`}
                >
                    <polyline points="9 18 15 12 9 6" />
                </svg>
                <div className="flex flex-col leading-none">
                    <span
                        className="text-xs font-semibold tracking-[0.15em] uppercase text-[var(--fg)] group-hover:text-[var(--gold)] transition-colors"
                        style={{ fontFamily: "var(--font-display)" }}
                    >
                        {title}
                    </span>
                    {subtitle && (
                        <span className="mt-0.5 text-[0.6rem] tracking-[0.2em] uppercase text-[var(--fg-dim)] data-mono">
                            {subtitle}
                        </span>
                    )}
                </div>
            </button>

            <div
                className={`overflow-hidden transition-all duration-300 ${open ? "opacity-100" : "max-h-0 opacity-0 pointer-events-none"
                    }`}
                style={open ? undefined : { maxHeight: 0 }}
            >
                {children}
            </div>
        </div>
    );
}

export default function StatsPage() {
    const router = useRouter();

    return (
        <div className="p-8 space-y-2">
            <div className="flex items-center gap-4 mb-6">
                <button
                    onClick={() => router.push("/")}
                    className="flex items-center gap-1.5 text-sm text-[var(--fg-dim)] hover:text-[var(--fg)] transition-colors"
                >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="15 18 9 12 15 6" />
                    </svg>
                    Back
                </button>

                <div className="flex flex-col leading-none">
                    <h1
                        className="text-sm font-semibold tracking-[0.2em] uppercase text-[var(--fg)]"
                        style={{ fontFamily: "var(--font-display)" }}
                    >
                        Stats
                    </h1>
                </div>
            </div>

            <Section title="Volume" subtitle="Relative volume ratios">
                <VolumeStudy />
            </Section>

            <div className="h-px bg-[var(--border-dim)]" />

            <Section title="Funding Study" subtitle="Forward returns by funding regime">
                <FundingStudy />
            </Section>
        </div>
    );
}
