"use client";

import { useEffect, useRef, useState } from "react";

type GroupedAssets = {
    crypto: string[];
    macro: string[];
};

type Props = {
    value: string;
    onChange: (value: string) => void;
    className?: string;
};

export default function AssetSelect({ value, onChange, className = "" }: Props) {
    const [groups, setGroups] = useState<GroupedAssets>({ crypto: [], macro: [] });
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        fetch("/api/db/assets?grouped=true")
            .then((r) => r.json())
            .then((data: GroupedAssets) => {
                setGroups(data);
            })
            .catch(() => {});
    }, []);

    // Close on outside click
    useEffect(() => {
        function handleClick(e: MouseEvent) {
            if (ref.current && !ref.current.contains(e.target as Node)) {
                setOpen(false);
            }
        }
        document.addEventListener("mousedown", handleClick);
        return () => document.removeEventListener("mousedown", handleClick);
    }, []);

    // Close on Escape
    useEffect(() => {
        function handleKey(e: KeyboardEvent) {
            if (e.key === "Escape") setOpen(false);
        }
        document.addEventListener("keydown", handleKey);
        return () => document.removeEventListener("keydown", handleKey);
    }, []);

    const allAssets = [...groups.crypto, ...groups.macro];
    const displayValue = allAssets.length === 0 ? value : value;

    return (
        <div ref={ref} className={`relative ${className}`}>
            {/* Trigger */}
            <button
                type="button"
                onClick={() => setOpen((o) => !o)}
                className={[
                    "flex items-center gap-2 px-3 py-1.5 rounded-md",
                    "border border-[var(--border)] bg-[var(--bg-inset)]",
                    "text-sm font-medium text-[var(--fg)]",
                    "hover:border-[var(--border-strong)] hover:bg-[var(--bg-raised)]",
                    "focus:outline-none focus:ring-1 focus:ring-[var(--gold)]",
                    "transition-colors cursor-pointer min-w-[7rem]",
                    open ? "border-[var(--gold)] ring-1 ring-[var(--gold)]" : "",
                ].join(" ")}
                style={{ fontFamily: "var(--font-mono)", fontSize: "0.8rem" }}
            >
                <span className="flex-1 text-left tracking-wider">{displayValue}</span>
                {/* Chevron */}
                <svg
                    width="11"
                    height="11"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="var(--gold)"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className={`shrink-0 transition-transform duration-150 ${open ? "rotate-180" : ""}`}
                >
                    <polyline points="6 9 12 15 18 9" />
                </svg>
            </button>

            {/* Panel */}
            {open && (
                <div
                    className={[
                        "absolute left-0 top-[calc(100%+4px)] z-50",
                        "min-w-[10rem] max-h-72 overflow-y-auto",
                        "rounded-md border border-[var(--border-strong)]",
                        "bg-[var(--bg-surface)]",
                        "shadow-[var(--shadow-raised)]",
                    ].join(" ")}
                >
                    {/* Gold sheen at the top */}
                    <div className="sticky top-0 h-px bg-[var(--gold)] opacity-40" />

                    {groups.crypto.length > 0 && (
                        <Group
                            label="Crypto"
                            items={groups.crypto}
                            selected={value}
                            onSelect={(v) => { onChange(v); setOpen(false); }}
                        />
                    )}

                    {groups.macro.length > 0 && (
                        <>
                            {groups.crypto.length > 0 && (
                                <div className="mx-3 my-1 h-px bg-[var(--border)]" />
                            )}
                            <Group
                                label="Macro"
                                items={groups.macro}
                                selected={value}
                                onSelect={(v) => { onChange(v); setOpen(false); }}
                            />
                        </>
                    )}

                    <div className="sticky bottom-0 h-px bg-[var(--gold)] opacity-20" />
                </div>
            )}
        </div>
    );
}

function Group({
    label,
    items,
    selected,
    onSelect,
}: {
    label: string;
    items: string[];
    selected: string;
    onSelect: (v: string) => void;
}) {
    return (
        <div className="py-1">
            {/* Section header */}
            <div
                className="px-3 pt-1.5 pb-0.5 text-[0.55rem] tracking-[0.25em] uppercase text-[var(--gold)] opacity-70"
                style={{ fontFamily: "var(--font-display)" }}
            >
                {label}
            </div>
            {items.map((item) => {
                const active = item === selected;
                return (
                    <button
                        key={item}
                        type="button"
                        onClick={() => onSelect(item)}
                        className={[
                            "w-full text-left px-3 py-1.5 text-sm transition-colors",
                            "flex items-center gap-2",
                            active
                                ? "bg-[var(--gold-wash)] text-[var(--gold-bright)]"
                                : "text-[var(--fg)] hover:bg-[var(--bg-raised)] hover:text-[var(--fg)]",
                        ].join(" ")}
                        style={{ fontFamily: "var(--font-mono)", fontSize: "0.8rem", letterSpacing: "0.06em" }}
                    >
                        {/* Active indicator dot */}
                        <span
                            className={`shrink-0 w-1 h-1 rounded-full ${active ? "bg-[var(--gold)]" : "bg-transparent"}`}
                        />
                        {item}
                    </button>
                );
            })}
        </div>
    );
}
