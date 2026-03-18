"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";

export default function LocalChartIndex() {
    const router = useRouter();
    const [assets, setAssets] = useState<string[]>([]);
    const [input, setInput] = useState("");
    const [filtered, setFiltered] = useState<string[]>([]);

    useEffect(() => {
        fetch("/api/db/assets").then((r) => r.json()).then(setAssets).catch(() => { });
    }, []);

    useEffect(() => {
        const q = input.trim().toUpperCase();
        setFiltered(q ? assets.filter((a) => a.includes(q)).slice(0, 8) : []);
    }, [input, assets]);

    function go(symbol: string) {
        if (symbol) router.push(`/localchart/${symbol.toUpperCase()}`);
    }

    function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
        if (e.key === "Enter") go(input);
    }

    return (
        <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
            <h1 className="text-xl font-semibold text-black dark:text-white">Local Chart</h1>
            <p className="text-sm text-zinc-400 dark:text-zinc-500">Enter a ticker to view its chart</p>

            <div className="relative w-72">
                <input
                    autoFocus
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="e.g. BTC"
                    className="w-full px-4 py-2.5 rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-black dark:text-white text-sm focus:outline-none focus:ring-1 focus:ring-zinc-400 dark:focus:ring-zinc-500 uppercase placeholder:normal-case placeholder:text-zinc-400"
                />
                {filtered.length > 0 && (
                    <ul className="absolute top-full mt-1 w-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-md overflow-hidden z-10 shadow-md">
                        {filtered.map((a) => (
                            <li key={a}>
                                <button
                                    onClick={() => go(a)}
                                    className="w-full text-left px-4 py-2 text-sm text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                                >
                                    {a}
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
            </div>

            <button
                onClick={() => go(input)}
                disabled={!input.trim()}
                className="px-5 py-2 rounded-md bg-black dark:bg-white text-white dark:text-black text-sm font-medium disabled:opacity-30 transition-opacity"
            >
                View Chart
            </button>
        </div>
    );
}
