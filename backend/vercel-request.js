export function normalizeRequest(req) {
    const url = new URL(req.url, "http://localhost");
    const route = url.searchParams.get("__unitrade_path");
    url.searchParams.delete("__unitrade_path");
    if (url.pathname === "/api/dispatch" && route !== null) {
        url.pathname = "/api/" + route.replace(/^\/+/, "");
    }
    req.url = url.pathname + url.search;
    // Vercel's own query property reflects the URL before normalization.
    // Removing it lets Express parse the cleaned URL with its usual rules.
    delete req.query;
}
