/**
 * GitHub REST API service: HTTP communication, validation, error handling,
 * rate limiting and caching. It knows nothing about the page; callers get
 * plain data objects or a GitHubApiError.
 *
 * Only public, unauthenticated HTTPS endpoints are used, so no token or
 * secret is ever part of the frontend. Unauthenticated clients may send
 * 60 requests per hour and IP address; one repository costs 2 requests,
 * and the cache below keeps repeat visits at 0.
 */

const API_BASE = "https://api.github.com";
const REQUEST_TIMEOUT_MS = 8000;
const CACHE_TTL_MS = 15 * 60 * 1000;
const CACHE_PREFIX = "github-insights:v1:";
const RATE_LIMIT_KEY = "github-insights:v1:rate-limit-reset";

/** Error with the information the UI needs to explain it to visitors. */
export class GitHubApiError extends Error {
    /**
     * @param {string} message
     * @param {object} details
     * @param {"network"|"timeout"|"not-found"|"rate-limit"|"http"|"invalid-data"} details.kind
     * @param {number} [details.status]  HTTP status code, if there was a response
     * @param {boolean} details.retryable  whether trying again can help
     * @param {number} [details.resetAt]  epoch ms when the rate limit resets
     */
    constructor(message, { kind, status, retryable, resetAt }) {
        super(message);
        this.name = "GitHubApiError";
        this.kind = kind;
        this.status = status;
        this.retryable = retryable;
        this.resetAt = resetAt;
    }
}

/* --- Storage ---------------------------------------------------------------
   localStorage can be missing or throw (blocked cookies, private mode, full
   quota). The site must keep working then, so every access is guarded and
   an in-memory Map takes over for the current page view. */

const memoryStore = new Map();

function readStore(key) {
    try {
        const raw = localStorage.getItem(key);
        return raw === null ? null : JSON.parse(raw);
    } catch {
        return memoryStore.get(key) ?? null;
    }
}

function writeStore(key, value) {
    memoryStore.set(key, value);
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch {
        // Quota exceeded or storage blocked: the in-memory copy is enough.
    }
}

/* --- HTTP ---------------------------------------------------------------- */

/**
 * Builds a GitHubApiError from a non-2xx response. GitHub answers an
 * exhausted rate limit with 403 or 429 and X-RateLimit-Remaining: 0;
 * X-RateLimit-Reset (epoch seconds) or Retry-After (seconds) say when
 * requests are allowed again.
 */
function errorFromResponse(response) {
    const { status, headers } = response;
    const remaining = headers.get("X-RateLimit-Remaining");
    const reset = Number(headers.get("X-RateLimit-Reset"));
    const retryAfter = Number(headers.get("Retry-After"));

    if (status === 429 || (status === 403 && remaining === "0")) {
        let resetAt = Date.now() + 60 * 1000;
        if (retryAfter > 0) {
            resetAt = Date.now() + retryAfter * 1000;
        } else if (reset > 0) {
            resetAt = reset * 1000;
        }
        writeStore(RATE_LIMIT_KEY, resetAt);
        return new GitHubApiError("GitHub rate limit reached", { kind: "rate-limit", status, retryable: true, resetAt });
    }

    if (status === 404) {
        return new GitHubApiError("Repository not found", { kind: "not-found", status, retryable: false });
    }

    // Other 4xx (e.g. 403 without exhausted limit) will not change on retry; 5xx may.
    return new GitHubApiError(`GitHub responded with HTTP ${status}`, { kind: "http", status, retryable: status >= 500 });
}

/**
 * GET request returning parsed JSON. AbortController cancels requests that
 * take longer than REQUEST_TIMEOUT_MS. Only the CORS-safelisted Accept
 * header is sent, so the browser needs no extra preflight request.
 */
async function getJson(path) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
        const response = await fetch(`${API_BASE}${path}`, {
            headers: { Accept: "application/vnd.github+json" },
            signal: controller.signal,
        });

        if (!response.ok) {
            throw errorFromResponse(response);
        }

        try {
            return await response.json();
        } catch {
            throw new GitHubApiError("Response is not valid JSON", { kind: "invalid-data", status: response.status, retryable: false });
        }
    } catch (error) {
        if (error instanceof GitHubApiError) {
            throw error;
        }
        if (error.name === "AbortError") {
            throw new GitHubApiError("Request timed out", { kind: "timeout", retryable: true });
        }
        // fetch() rejects with a TypeError when the network is unreachable.
        throw new GitHubApiError("Network error", { kind: "network", retryable: true });
    } finally {
        clearTimeout(timer);
    }
}

/* --- Validation ------------------------------------------------------------
   External data is checked before use and reduced to the fields the page
   needs, so unexpected responses can never reach the DOM. */

function isPlainObject(value) {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toRepositoryData(repository, languages, owner, repo) {
    const expectedName = `${owner}/${repo}`.toLowerCase();
    const pushedAt = Date.parse(repository?.pushed_at);

    const isValid =
        isPlainObject(repository) &&
        typeof repository.full_name === "string" &&
        repository.full_name.toLowerCase() === expectedName &&
        typeof repository.html_url === "string" &&
        repository.html_url.startsWith("https://github.com/") &&
        !Number.isNaN(pushedAt) &&
        isPlainObject(languages) &&
        Object.values(languages).every((bytes) => Number.isFinite(bytes) && bytes >= 0);

    if (!isValid) {
        throw new GitHubApiError("Unexpected API response", { kind: "invalid-data", retryable: false });
    }

    return {
        fullName: repository.full_name,
        url: repository.html_url,
        pushedAt: new Date(pushedAt).toISOString(),
        languages: Object.fromEntries(Object.entries(languages).filter(([name]) => typeof name === "string" && name)),
    };
}

/** Checks a cache entry, which could have been altered in localStorage. */
function isRepositoryData(data) {
    return (
        isPlainObject(data) &&
        typeof data.fullName === "string" &&
        typeof data.url === "string" &&
        data.url.startsWith("https://github.com/") &&
        !Number.isNaN(Date.parse(data.pushedAt)) &&
        isPlainObject(data.languages) &&
        Object.values(data.languages).every((bytes) => Number.isFinite(bytes) && bytes >= 0)
    );
}

/* --- Public API ---------------------------------------------------------- */

// Requests in progress, so that parallel callers share one request.
const pendingRequests = new Map();

async function fetchRepositoryData(owner, repo) {
    const blockedUntil = readStore(RATE_LIMIT_KEY);
    if (typeof blockedUntil === "number" && blockedUntil > Date.now()) {
        // Do not send requests that GitHub would reject anyway.
        throw new GitHubApiError("GitHub rate limit reached", { kind: "rate-limit", retryable: true, resetAt: blockedUntil });
    }

    const base = `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
    // Both requests are independent, so they run in parallel.
    const [repository, languages] = await Promise.all([getJson(base), getJson(`${base}/languages`)]);

    return toRepositoryData(repository, languages, owner, repo);
}

/**
 * Returns repository details and language statistics.
 *
 * Resolves to { data, fetchedAt, stale, error }:
 * - fresh cache (younger than 15 minutes): no request at all
 * - otherwise one request pair; the result is cached with its timestamp
 * - if that fails and an older cache entry exists, the old data is
 *   returned with stale: true and the error, instead of nothing
 * Rejects with GitHubApiError only when there is no data at all.
 */
export async function getRepositoryInsights(owner, repo) {
    const cacheKey = `${CACHE_PREFIX}${owner}/${repo}`.toLowerCase();
    const cached = readStore(cacheKey);
    const hasCache = isPlainObject(cached) && Number.isFinite(cached.fetchedAt) && isRepositoryData(cached.data);

    if (hasCache && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
        return { data: cached.data, fetchedAt: cached.fetchedAt, stale: false, error: null };
    }

    if (!pendingRequests.has(cacheKey)) {
        const request = fetchRepositoryData(owner, repo)
            .then((data) => {
                const entry = { data, fetchedAt: Date.now() };
                writeStore(cacheKey, entry);
                return entry;
            })
            .finally(() => pendingRequests.delete(cacheKey));
        pendingRequests.set(cacheKey, request);
    }

    try {
        const entry = await pendingRequests.get(cacheKey);
        return { data: entry.data, fetchedAt: entry.fetchedAt, stale: false, error: null };
    } catch (error) {
        if (hasCache) {
            return { data: cached.data, fetchedAt: cached.fetchedAt, stale: true, error };
        }
        throw error;
    }
}
