import Link from "next/link";

/**
 * The cartouche every page opens with: an optional back link, a gold eyebrow,
 * the title in the display face, a subtitle, and a gilt rule closing it off.
 * `right` holds page-level controls that sit on the title's baseline.
 */
export default function PageHeader({
    eyebrow,
    title,
    subtitle,
    back,
    right,
}: {
    eyebrow?: string;
    title: React.ReactNode;
    subtitle?: React.ReactNode;
    back?: { href: string; label: string };
    right?: React.ReactNode;
}) {
    return (
        <div className="mb-7">
            {back && (
                <Link
                    href={back.href}
                    className="mb-3 inline-flex items-center gap-1.5 text-[0.62rem] tracking-[0.16em]
                               uppercase text-[var(--fg-dim)] hover:text-[var(--gold)] transition-colors"
                    style={{ fontFamily: "var(--font-display)" }}
                >
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                        strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="15 18 9 12 15 6" />
                    </svg>
                    {back.label}
                </Link>
            )}

            <div className="flex items-end justify-between gap-4 flex-wrap">
                <div>
                    {eyebrow && <p className="eyebrow mb-1.5">{eyebrow}</p>}
                    <h1 className="text-[1.6rem] text-[var(--fg)]">{title}</h1>
                    {subtitle && (
                        <p className="text-xs mt-1.5 text-[var(--fg-muted)]">{subtitle}</p>
                    )}
                </div>
                {right && <div className="flex items-end gap-3 flex-wrap">{right}</div>}
            </div>

            <div className="rule-gold mt-5" />
        </div>
    );
}
