"use client";

import { useTheme } from "../providers";

export default function Navbar() {
    const { theme, toggle } = useTheme();

    return (
        <header className="fixed top-0 left-0 right-0 z-50 h-14 border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-black flex items-center px-6 justify-between">
            <div className="flex items-center gap-2">
                {/* Logo mark */}
                <svg width="22" height="22" viewBox="0 0 22 22" fill="none" className="text-black dark:text-white">
                    <rect x="1" y="1" width="9" height="9" rx="2" fill="currentColor" />
                    <rect x="12" y="1" width="9" height="9" rx="2" fill="currentColor" opacity="0.4" />
                    <rect x="1" y="12" width="9" height="9" rx="2" fill="currentColor" opacity="0.4" />
                    <rect x="12" y="12" width="9" height="9" rx="2" fill="currentColor" />
                </svg>
                <span className="font-semibold tracking-tight text-black dark:text-white text-base">
                    BlockFlow
                </span>
            </div>

            <div className="flex items-center gap-3">
                <span className="text-xs text-zinc-400 dark:text-zinc-500 hidden sm:block">
                    Hyperliquid Analytics
                </span>
                <button
                    onClick={toggle}
                    aria-label="Toggle theme"
                    className="w-8 h-8 rounded-full flex items-center justify-center border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors text-zinc-600 dark:text-zinc-400"
                >
                    {theme === "dark" ? (
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <circle cx="12" cy="12" r="5" />
                            <line x1="12" y1="1" x2="12" y2="3" />
                            <line x1="12" y1="21" x2="12" y2="23" />
                            <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
                            <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
                            <line x1="1" y1="12" x2="3" y2="12" />
                            <line x1="21" y1="12" x2="23" y2="12" />
                            <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
                            <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
                        </svg>
                    ) : (
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                        </svg>
                    )}
                </button>
            </div>
        </header>
    );
}
