"use client";

import { useTheme } from "../providers";

export default function Navbar() {
    const { theme, toggle } = useTheme();

    return (
        <header
            className="fixed top-0 left-0 right-0 z-50 h-14 flex items-center px-6 justify-between
                       bg-[var(--bg-chrome)] border-b border-[var(--border)]"
            style={{ boxShadow: "var(--shadow-panel)" }}
        >
            {/* Gold leaf laid along the bottom edge of the header */}
            <div className="absolute bottom-0 left-0 right-0 rule-gold" />

            {/* ── Sigil + wordmark ── */}
            <div className="flex items-center gap-3">
                {/* Quartered square inside a ring — a seal on an astronomical chart */}
                <svg width="26" height="26" viewBox="0 0 26 26" fill="none" aria-hidden="true">
                    <circle cx="13" cy="13" r="12" stroke="var(--gold)" strokeWidth="0.75" opacity="0.55" />
                    <circle cx="13" cy="13" r="9" stroke="var(--border-strong)" strokeWidth="0.5" opacity="0.7" />
                    <rect x="5.5" y="5.5" width="6.4" height="6.4" rx="1" fill="var(--gold)" />
                    <rect x="14.1" y="5.5" width="6.4" height="6.4" rx="1" fill="var(--silver)" opacity="0.5" />
                    <rect x="5.5" y="14.1" width="6.4" height="6.4" rx="1" fill="var(--silver)" opacity="0.5" />
                    <rect x="14.1" y="14.1" width="6.4" height="6.4" rx="1" fill="var(--gold)" />
                </svg>

                <span
                    className="text-sm font-semibold tracking-[0.24em] text-[var(--fg)]"
                    style={{ fontFamily: "var(--font-display)" }}
                >
                    BLOCKFLOW
                </span>
            </div>

            {/* ── Right: inscription + theme toggle ── */}
            <div className="flex items-center gap-4">
                <button
                    onClick={toggle}
                    aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
                    className="relative w-8 h-8 rounded-full flex items-center justify-center
                               border border-[var(--border)] bg-[var(--bg-inset)]
                               text-[var(--fg-muted)]
                               hover:border-[var(--gold)] hover:text-[var(--gold)]
                               transition-colors"
                >
                    {theme === "dark" ? (
                        /* Sun with rays — the day face of the dial */
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none"
                            stroke="currentColor" strokeWidth="1.6"
                            strokeLinecap="round" strokeLinejoin="round">
                            <circle cx="12" cy="12" r="4.5" />
                            <path d="M12 1.5v2.5M12 20v2.5M4.2 4.2l1.8 1.8M18 18l1.8 1.8M1.5 12H4M20 12h2.5M4.2 19.8L6 18M18 6l1.8-1.8" />
                        </svg>
                    ) : (
                        /* Crescent with a star — the night face */
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none"
                            stroke="currentColor" strokeWidth="1.6"
                            strokeLinecap="round" strokeLinejoin="round">
                            <path d="M20.5 14.3A8.6 8.6 0 1 1 10.2 3.4 6.8 6.8 0 0 0 20.5 14.3z" />
                        </svg>
                    )}
                </button>
            </div>
        </header>
    );
}
