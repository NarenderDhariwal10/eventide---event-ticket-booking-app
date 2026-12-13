const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:4000/api";
export async function api(path, options = {}, token) {
    const headers = new Headers(options.headers);
    if (options.body && !headers.has("Content-Type"))
        headers.set("Content-Type", "application/json");
    if (token)
        headers.set("Authorization", `Bearer ${token}`);
    const response = await fetch(`${API_URL}${path}`, { ...options, headers });
    if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.message ?? `Request failed (${response.status}).`);
    }
    if (response.status === 204)
        return undefined;
    return response.json();
}
export const formatMoney = (value) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 }).format(value);
export const formatDate = (value, options = {}) => new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    ...options
}).format(new Date(value));
