"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type NavItem = {
    label: string;
    href: string;
    icon: React.ReactNode;
};

type NavSection = {
    section: string;
    items: NavItem[];
};

const nav: (NavItem | NavSection)[] = [
    {
        label: "Dashboard",
        href: "/",
        icon: (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" />
                <rect x="14" y="14" width="7" height="7" /><rect x="3" y="14" width="7" height="7" />
            </svg>
        ),
    },
    {
        section: "Charts",
        items: [
            {
                label: "Hype Chart",
                href: "/chart",
                icon: (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
                    </svg>
                ),
            },
            {
                label: "Local Chart",
                href: "/localchart",
                icon: (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="3 17 9 11 13 15 21 7" />
                        <polyline points="14 7 21 7 21 14" />
                    </svg>
                ),
            },
            {
                label: "Ratio Chart",
                href: "/localchart/ratio",
                icon: (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <line x1="12" y1="2" x2="12" y2="22" />
                        <polyline points="4 9 12 5 20 9" />
                        <polyline points="4 15 12 19 20 15" />
                    </svg>
                ),
            },
            {
                label: "Trading View",
                href: "/tradingview",
                icon: (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="2" y="3" width="20" height="14" rx="2" />
                        <line x1="8" y1="21" x2="16" y2="21" />
                        <line x1="12" y1="17" x2="12" y2="21" />
                    </svg>
                ),
            },
        ],
    },
    {
        section: "Astro",
        items: [
            {
                label: "Numerology",
                href: "/numerology",
                icon: (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="10" />
                        <path d="M12 6v6l4 2" />
                    </svg>
                ),
            },
            {
                label: "Astro Cycles",
                href: "/astro-cycles",
                icon: (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                    </svg>
                ),
            },
        ],
    },
];

function isSection(item: NavItem | NavSection): item is NavSection {
    return "section" in item;
}

export default function Sidebar() {
    const pathname = usePathname();

    const isActive = (href: string) =>
        href === "/" ? pathname === "/" : pathname.startsWith(href);

    return (
        <aside className="fixed top-14 left-0 bottom-0 w-56 border-r border-zinc-200 dark:border-zinc-800 bg-white dark:bg-black flex flex-col py-4 z-40">
            <nav className="flex flex-col gap-0.5 px-3 flex-1">
                {nav.map((entry) => {
                    if (isSection(entry)) {
                        return (
                            <div key={entry.section} className="mt-4 first:mt-0">
                                <p className="px-3 mb-1 text-[10px] font-semibold uppercase tracking-widest text-zinc-400 dark:text-zinc-600">
                                    {entry.section}
                                </p>
                                {entry.items.map(({ label, href, icon }) => (
                                    <Link
                                        key={label}
                                        href={href}
                                        className={`flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors
                                            ${isActive(href)
                                                ? "bg-black text-white dark:bg-white dark:text-black font-medium"
                                                : "text-zinc-500 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900 hover:text-black dark:hover:text-white"
                                            }`}
                                    >
                                        {icon}
                                        {label}
                                    </Link>
                                ))}
                            </div>
                        );
                    }

                    const { label, href, icon } = entry;
                    return (
                        <Link
                            key={label}
                            href={href}
                            className={`flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors
                                ${isActive(href)
                                    ? "bg-black text-white dark:bg-white dark:text-black font-medium"
                                    : "text-zinc-500 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900 hover:text-black dark:hover:text-white"
                                }`}
                        >
                            {icon}
                            {label}
                        </Link>
                    );
                })}
            </nav>

            <div className="px-4 pb-2 border-t border-zinc-200 dark:border-zinc-800 pt-4">
                <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    <span className="text-xs text-zinc-400 dark:text-zinc-500">Live feed active</span>
                </div>
            </div>
        </aside>
    );
}
