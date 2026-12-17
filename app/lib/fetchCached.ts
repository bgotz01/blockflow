// Client-side in-memory cache for JSON GETs. Concurrent callers share one
// in-flight request, and repeat visits within TTL_MS resolve instantly.
// Lives until a full page reload; failed requests are evicted so they retry.

const TTL_MS = 5 * 60 * 1000;

const cache = new Map<string, { at: number; promise: Promise<unknown> }>();

export function fetchJsonCached<T>(url: string): Promise<T> {
    const hit = cache.get(url);
    if (hit && Date.now() - hit.at < TTL_MS) return hit.promise as Promise<T>;

    const promise = fetch(url).then((res) => {
        if (!res.ok) throw new Error(`${res.status} ${url}`);
        return res.json();
    });
    promise.catch(() => cache.delete(url));
    cache.set(url, { at: Date.now(), promise });
    return promise as Promise<T>;
}
