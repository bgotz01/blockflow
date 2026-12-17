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
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" />
                <rect x="14" y="14" width="7" height="7" /><rect x="3" y="14" width="7" height="7" />
            </svg>
        ),
    },
    {
        label: "Data",
        href: "/data",
        icon: (
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 3h18v4H3z" /><path d="M3 10h18v4H3z" /><path d="M3 17h18v4H3z" />
            </svg>
        ),
    },
    {
        label: "Stats",
        href: "/stats",
        icon: (
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="4" y1="20" x2="4" y2="14" />
                <line x1="10" y1="20" x2="10" y2="10" />
                <line x1="16" y1="20" x2="16" y2="16" />
                <line x1="22" y1="20" x2="22" y2="6" />
            </svg>
        ),
    },
    {
        label: "Metrics",
        href: "/metrics",
        icon: (
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="12" width="4" height="9" />
                <rect x="10" y="7" width="4" height="14" />
                <rect x="17" y="3" width="4" height="18" />
                <line x1="3" y1="21" x2="21" y2="21" />
            </svg>
        ),
    },
    {
        label: "Wallets",
        href: "/wallets",
        icon: (
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 7a2 2 0 0 1 2-2h13a1 1 0 0 1 1 1v3" />
                <path d="M3 7v11a2 2 0 0 0 2 2h14a1 1 0 0 0 1-1v-3" />
                <path d="M21 10h-5a2 2 0 0 0 0 4h5z" />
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
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
                    </svg>
                ),
            },
            {
                label: "Local Chart",
                href: "/localchart",
                icon: (
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="3 17 9 11 13 15 21 7" />
                        <polyline points="14 7 21 7 21 14" />
                    </svg>
                ),
            },
            {
                label: "Ratio Chart",
                href: "/localchart/ratio",
                icon: (
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                        <line x1="12" y1="2" x2="12" y2="22" />
                        <polyline points="4 9 12 5 20 9" />
                        <polyline points="4 15 12 19 20 15" />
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
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="10" />
                        <path d="M12 6v6l4 2" />
                    </svg>
                ),
            },
            {
                label: "Astro Cycles",
                href: "/astro-cycles",
                icon: (
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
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
        href === "/" ? pathname === "/" : pathname === href || (pathname.startsWith(href + "/") && href !== "/localchart");

    return (
        <aside className="fixed top-14 left-0 bottom-0 w-56 z-40
                          flex flex-col py-5
                          bg-[var(--bg-chrome)]
                          border-r border-[var(--border)]
                          sidebar-scroll overflow-y-auto">

            {/* A gilt rule running the height of the rail, as on a bound spine */}
            <div className="pointer-events-none absolute top-0 bottom-0 right-0 w-px
                            bg-gradient-to-b from-transparent via-[var(--gold-dim)] to-transparent
                            opacity-40" />

            <nav className="flex flex-col gap-0.5 px-3 flex-1">
                {nav.map((entry) => {
                    if (isSection(entry)) {
                        return (
                            <div key={entry.section} className="mt-6 first:mt-0">
                                <div className="ruling-line px-1 mb-2">
                                    {entry.section}
                                </div>
                                {entry.items.map(({ label, href, icon }) => (
                                    <NavLink key={label} href={href} label={label}
                                        icon={icon} active={isActive(href)} />
                                ))}
                            </div>
                        );
                    }
                    const { label, href, icon } = entry;
                    return (
                        <NavLink key={label} href={href} label={label}
                            icon={icon} active={isActive(href)} />
                    );
                })}
            </nav>

            {/* ── Footer: the instrument is powered and reading ── */}
            <div className="mx-3 mt-6">
                <div className="rule-gold mb-3" />
                <div className="flex items-center gap-2 px-1">
                    <span className="live-dot" />
                    <span className="text-[0.58rem] tracking-[0.18em] uppercase data-mono
                                     text-[var(--fg-muted)]">
                        Live Feed Active
                    </span>
                </div>
            </div>
        </aside>
    );
}

/* ── NavLink ─────────────────────────────────────────────────────
   Inactive entries sit flush; the active one is marked with a gold
   rule on its leading edge, the way a passage is ruled in a ledger.
─────────────────────────────────────────────────────────────────── */
function NavLink({
    href,
    label,
    icon,
    active,
}: {
    href: string;
    label: string;
    icon: React.ReactNode;
    active: boolean;
}) {
    return (
        <Link
            href={href}
            aria-current={active ? "page" : undefined}
            className={[
                "group relative flex items-center gap-2.5 pl-3 pr-2 py-2 rounded-sm",
                "border-l-2 transition-colors duration-200",
                // The rail is the darkest ground in the app, so an entry lifts
                // toward the page as it gains state: chrome → page → surface.
                active
                    ? "border-[var(--gold)] bg-[var(--bg-surface)] text-[var(--fg)]"
                    : "border-transparent text-[var(--fg-muted)]"
                    + " hover:border-[var(--border-strong)] hover:bg-[var(--bg)]"
                    + " hover:text-[var(--fg)]",
            ].join(" ")}
        >
            <span
                className={[
                    "shrink-0 transition-colors",
                    active
                        ? "text-[var(--gold)]"
                        : "text-[var(--fg-dim)] group-hover:text-[var(--silver)]",
                ].join(" ")}
            >
                {icon}
            </span>

            <span
                className="truncate"
                style={{
                    fontFamily: "var(--font-display)",
                    fontSize: "0.68rem",
                    fontWeight: active ? 600 : 500,
                    letterSpacing: "0.11em",
                    textTransform: "uppercase",
                }}
            >
                {label}
            </span>
        </Link>
    );
}
