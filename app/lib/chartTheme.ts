/**
 * Chart palette — the canvas equivalent of the tokens in globals.css.
 *
 * lightweight-charts and hand-rolled SVG need concrete colour strings, so the
 * design tokens are mirrored here. Keep these in sync with `app/globals.css`;
 * anything drawn on a canvas should read from this file rather than inlining
 * a hex value.
 */

export type ChartTheme = {
    /** Canvas ground — mirrors --bg-canvas: a whisper below the panel it sits in. */
    bg: string;
    /** Axis labels, tick text — --fg-dim. */
    text: string;
    /** Axis lines and the outer frame — --border. */
    border: string;
    /** Grid lattice inside the plot area — fainter than the frame. */
    grid: string;
    /** Crosshair rule. */
    crosshair: string;

    up: string;
    down: string;

    gold: string;
    goldDim: string;
    silver: string;
    silverDim: string;
    blue: string;
    cyan: string;
    violet: string;
    amber: string;

    /** Neutral reference lines (quartile bands, zero rules). */
    reference: string;
    /** Translucent fills under a series. */
    fillUp: string;
    fillDown: string;
    fillNeutral: string;
};

const dark: ChartTheme = {
    bg: "#0b111e",
    text: "#5d6d90",
    border: "#1c2c4a",
    grid: "#17213a",
    crosshair: "#2c4370",

    up: "#45d68a",
    down: "#ff6b6b",

    gold: "#d4b264",
    goldDim: "#8a7038",
    silver: "#9aabca",
    silverDim: "#5d6d90",
    blue: "#4a86f0",
    cyan: "#4cc4f0",
    violet: "#a78bfa",
    amber: "#e0a94a",

    reference: "#2c4370",
    fillUp: "rgba(69, 214, 138, 0.15)",
    fillDown: "rgba(255, 107, 107, 0.15)",
    fillNeutral: "rgba(154, 171, 202, 0.12)",
};

const light: ChartTheme = {
    bg: "#f7f7f7",
    text: "#878787",
    border: "#d3d3d3",
    grid: "#ebebeb",
    crosshair: "#b5b5b5",

    up: "#12813d",
    down: "#c62222",

    gold: "#8f6a18",
    goldDim: "#c4a86a",
    silver: "#3f3f3f",
    silverDim: "#b5b5b5",
    blue: "#1d54cc",
    cyan: "#0b7ab0",
    violet: "#7c3aed",
    amber: "#b8801a",

    reference: "#d3d3d3",
    fillUp: "rgba(18, 129, 61, 0.14)",
    fillDown: "rgba(198, 34, 34, 0.14)",
    fillNeutral: "rgba(92, 106, 140, 0.12)",
};

export function chartTheme(isDark: boolean): ChartTheme {
    return isDark ? dark : light;
}

/**
 * Moving-average / period series colours.
 *
 * These are deliberately theme-independent: the same swatch appears in a
 * canvas series and in the HTML legend beside it, and a colour that shifted
 * between themes would break that pairing. Each value is chosen to hold
 * contrast against both the light and the dark canvas ground.
 */
export const MA_COLORS = {
    ma50: "#d0a03a",   // gold
    ma200: "#3f7fe0",  // blue
    ma500: "#9b6ef3",  // violet
} as const;

/** Same three accents keyed by bare period, for z-score / volatility charts. */
export const PERIOD_COLORS = {
    "50": MA_COLORS.ma50,
    "200": MA_COLORS.ma200,
    "500": MA_COLORS.ma500,
} as const;

/** Divergence pairs get their own keys but share the accent ramp. */
export const PAIR_COLORS = {
    "50_200": MA_COLORS.ma50,
    "200_500": MA_COLORS.ma500,
    "50_500": MA_COLORS.ma200,
} as const;

/** Correlation heat ramp — cold blue through gold to warm red. */
export function correlationColor(v: number): string {
    if (v >= 0.7) return "#2f9e6a";
    if (v >= 0.3) return "#6aa845";
    if (v >= -0.3) return "#d0a03a";
    if (v >= -0.7) return "#dd8036";
    return "#d94848";
}

/**
 * Candle / histogram direction colours.
 *
 * Theme-independent for the same reason as MA_COLORS, and because a trader
 * reading the tape should see the same green and red whichever mode they are
 * in. Both values are tuned to hold against the light and dark canvas grounds.
 */
export const UP = "#2eb87a";
export const DOWN = "#ec5a58";

/**
 * Trend-percentile metric ramps. Each metric family keeps one hue and darkens
 * with the period, so a 50/200/500 trio reads as one group at a glance.
 * Theme-independent, like the other canvas palettes.
 */
export const METRIC_RAMPS = {
    divergence: { "50": "#e0bb63", "200": "#c1932e", "500": "#8a6a1e" },
    slope: { "50": "#6fa3f0", "200": "#3f7fe0", "500": "#28518f" },
    streak: { "50": "#b795f5", "200": "#9b6ef3", "500": "#6742a8" },
} as const;

/** Composite trend score — gold, the accent of the whole system. */
export const SCORE_COLOR = "#d0a03a";
