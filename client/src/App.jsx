import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowDownRight, ArrowRight, CalendarDays, Check, ChevronDown, Clock3, Compass, MapPin, Minus, Plus, Search, ShieldCheck, Sparkles, Ticket, TicketCheck, X } from "lucide-react";
import { api, formatDate, formatMoney } from "./api";
const categories = ["all", "concert", "conference", "sports", "theatre", "festival"];
const emptyDraft = () => ({
    code: "", name: "", venue: "", category: "concert",
    startsAt: "", ticketPrice: "", seatsAvailable: "", description: "", imageUrl: ""
});
const eventGlyphs = {
    concert: "♪", conference: "✳", sports: "↗", theatre: "✦", festival: "✺", other: "✧"
};
const palettes = {
    concert: "rose", conference: "blue", sports: "green", theatre: "violet", festival: "amber", other: "rose"
};
function readStoredUser() {
    try {
        const stored = localStorage.getItem("eventide-session");
        return stored ? JSON.parse(stored) : null;
    }
    catch {
        localStorage.removeItem("eventide-session");
        return null;
    }
}
function App() {
    const [session, setSession] = useState(readStoredUser);
    const [events, setEvents] = useState([]);
    const [bookings, setBookings] = useState([]);
    const [activeView, setActiveView] = useState("discover");
    const [category, setCategory] = useState("all");
    const [query, setQuery] = useState("");
    const [venue, setVenue] = useState("");
    const [dateFrom, setDateFrom] = useState("");
    const [dateTo, setDateTo] = useState("");
    const [minPrice, setMinPrice] = useState("");
    const [maxPrice, setMaxPrice] = useState("");
    const [total, setTotal] = useState(0);
    const [loading, setLoading] = useState(true);
    const [notice, setNotice] = useState("");
    const [authMode, setAuthMode] = useState(null);
    const [authBusy, setAuthBusy] = useState(false);
    const [authError, setAuthError] = useState("");
    const [authName, setAuthName] = useState("");
    const [authEmail, setAuthEmail] = useState("");
    const [authPassword, setAuthPassword] = useState("");
    const [ticketCounts, setTicketCounts] = useState({});
    const [eventDialog, setEventDialog] = useState(false);
    const [eventDraft, setEventDraft] = useState(emptyDraft);
    const [editingEvent, setEditingEvent] = useState(null);
    const [adminBusy, setAdminBusy] = useState(false);
    const [searchOpen, setSearchOpen] = useState(false);
    const token = session?.token ?? null;
    const isAdmin = session?.user.role === "admin";
    const searchParams = useMemo(() => ({
        name: query.trim(), venue: venue.trim(), category, from: dateFrom, to: dateTo, minPrice, maxPrice
    }), [category, dateFrom, dateTo, maxPrice, minPrice, query, venue]);
    const loadEvents = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            if (searchParams.name)
                params.set("name", searchParams.name);
            if (searchParams.venue)
                params.set("venue", searchParams.venue);
            if (searchParams.category !== "all")
                params.set("category", searchParams.category);
            if (searchParams.from)
                params.set("from", searchParams.from);
            if (searchParams.to)
                params.set("to", searchParams.to);
            if (searchParams.minPrice)
                params.set("minPrice", searchParams.minPrice);
            if (searchParams.maxPrice)
                params.set("maxPrice", searchParams.maxPrice);
            const result = await api(`/events/search?${params.toString()}`);
            setEvents(result.events);
            setTotal(result.total);
        }
        catch (error) {
            setNotice(error instanceof Error ? error.message : "Could not load events.");
        }
        finally {
            setLoading(false);
        }
    }, [searchParams]);
    useEffect(() => { void loadEvents(); }, [loadEvents]);
    useEffect(() => {
        if (!notice)
            return;
        const timeout = window.setTimeout(() => setNotice(""), 3800);
        return () => window.clearTimeout(timeout);
    }, [notice]);
    const loadBookings = useCallback(async () => {
        if (!token)
            return;
        try {
            const result = await api("/bookings/me", {}, token);
            setBookings(result.bookings);
        }
        catch (error) {
            setNotice(error instanceof Error ? error.message : "Could not load your bookings.");
        }
    }, [token]);
    useEffect(() => {
        if (activeView === "bookings")
            void loadBookings();
    }, [activeView, loadBookings]);
    function showAuth(mode) {
        setAuthError("");
        setAuthMode(mode);
    }
    async function submitAuth(event) {
        event.preventDefault();
        setAuthBusy(true);
        setAuthError("");
        try {
            const route = authMode === "register" ? "/auth/register" : "/auth/login";
            const body = authMode === "register"
                ? { name: authName, email: authEmail, password: authPassword }
                : { email: authEmail, password: authPassword };
            const result = await api(route, { method: "POST", body: JSON.stringify(body) });
            localStorage.setItem("eventide-session", JSON.stringify(result));
            setSession(result);
            setAuthMode(null);
            setAuthPassword("");
            setNotice(`Welcome${authMode === "register" ? " to Eventide" : " back"}, ${result.user.name.split(" ")[0]}.`);
        }
        catch (error) {
            setAuthError(error instanceof Error ? error.message : "Could not authenticate.");
        }
        finally {
            setAuthBusy(false);
        }
    }
    function signOut() {
        localStorage.removeItem("eventide-session");
        setSession(null);
        setActiveView("discover");
        setBookings([]);
        setNotice("You have been signed out.");
    }
    async function bookEvent(item) {
        if (!session) {
            showAuth("login");
            return;
        }
        const tickets = ticketCounts[item._id] ?? 1;
        try {
            const result = await api(`/events/${item._id}/book`, { method: "POST", body: JSON.stringify({ tickets }) }, token);
            setNotice(`${tickets} ${tickets === 1 ? "ticket" : "tickets"} booked for ${item.name}.`);
            setBookings((current) => [result.booking, ...current]);
            await loadEvents();
        }
        catch (error) {
            setNotice(error instanceof Error ? error.message : "Booking could not be completed.");
            await loadEvents();
        }
    }
    async function cancelBooking(booking) {
        try {
            await api(`/bookings/${booking._id}/cancel`, { method: "POST" }, token);
            setNotice("Booking cancelled. Your seats have been returned.");
            await Promise.all([loadBookings(), loadEvents()]);
        }
        catch (error) {
            setNotice(error instanceof Error ? error.message : "Could not cancel this booking.");
        }
    }
    function openCreateEvent() {
        setEditingEvent(null);
        setEventDraft(emptyDraft());
        setEventDialog(true);
    }
    function openEditEvent(item) {
        setEditingEvent(item._id);
        setEventDraft({
            code: item.code,
            name: item.name,
            venue: item.venue,
            category: item.category,
            startsAt: toLocalDateTime(item.startsAt),
            ticketPrice: String(item.ticketPrice),
            seatsAvailable: String(item.seatsAvailable),
            description: item.description ?? "",
            imageUrl: item.imageUrl ?? ""
        });
        setEventDialog(true);
    }
    async function saveEvent(event) {
        event.preventDefault();
        setAdminBusy(true);
        try {
            const body = {
                ...eventDraft,
                startsAt: new Date(eventDraft.startsAt).toISOString(),
                ticketPrice: Number(eventDraft.ticketPrice),
                seatsAvailable: Number(eventDraft.seatsAvailable)
            };
            await api(editingEvent ? `/events/${editingEvent}` : "/events", { method: editingEvent ? "PUT" : "POST", body: JSON.stringify(body) }, token);
            setEventDialog(false);
            setNotice(editingEvent ? "Event details updated." : "Your event is live.");
            await loadEvents();
        }
        catch (error) {
            setNotice(error instanceof Error ? error.message : "Could not save this event.");
        }
        finally {
            setAdminBusy(false);
        }
    }
    async function deleteEvent(item) {
        if (!window.confirm(`Delete “${item.name}”? This cannot be undone.`))
            return;
        try {
            await api(`/events/${item._id}`, { method: "DELETE" }, token);
            setNotice("Event deleted.");
            await loadEvents();
        }
        catch (error) {
            setNotice(error instanceof Error ? error.message : "Could not delete this event.");
        }
    }
    async function addSeats(item) {
        const seats = window.prompt(`How many seats would you like to add to ${item.name}?`, "50");
        if (seats === null)
            return;
        const count = Number(seats);
        if (!Number.isInteger(count) || count < 1) {
            setNotice("Enter a whole number of at least one seat.");
            return;
        }
        try {
            await api(`/events/${item._id}/add-seats`, { method: "POST", body: JSON.stringify({ seats: count }) }, token);
            setNotice(`${count} seats added.`);
            await loadEvents();
        }
        catch (error) {
            setNotice(error instanceof Error ? error.message : "Could not add seats.");
        }
    }
    function applyCategory(value) {
        setCategory(value);
    }
    const heroEvent = events[0];
    return (_jsxs("div", { className: "app-shell", children: [_jsxs("header", { className: "topbar", children: [_jsxs("a", { className: "brand", href: "#", onClick: () => setActiveView("discover"), "aria-label": "Eventide home", children: [_jsx("span", { className: "brand-mark", children: _jsx(TicketCheck, { size: 19, strokeWidth: 2.2 }) }), _jsxs("span", { children: ["eventide", _jsx("span", { className: "brand-period", children: "." })] })] }), _jsxs("nav", { className: "main-nav", "aria-label": "Main navigation", children: [_jsx("button", { className: activeView === "discover" ? "nav-link active" : "nav-link", onClick: () => setActiveView("discover"), children: "Discover" }), session && _jsx("button", { className: activeView === "bookings" ? "nav-link active" : "nav-link", onClick: () => setActiveView("bookings"), children: "My tickets" })] }), _jsxs("div", { className: "header-actions", children: [_jsx("button", { className: "header-search", onClick: () => {
                                    setActiveView("discover");
                                    setSearchOpen(true);
                                    window.setTimeout(() => document.getElementById("event-search")?.focus(), 0);
                                }, "aria-label": "Search events", children: _jsx(Search, { size: 17 }) }), session ? (_jsxs("div", { className: "account-wrap", children: [_jsxs("button", { className: "account-button", onClick: () => setActiveView("bookings"), children: [_jsx("span", { className: "avatar", children: session.user.name.slice(0, 1).toUpperCase() }), _jsx("span", { className: "account-name", children: session.user.name.split(" ")[0] }), isAdmin && _jsx(ShieldCheck, { className: "admin-indicator", size: 14 }), _jsx(ChevronDown, { size: 14, className: "account-chevron" })] }), _jsx("button", { className: "signout-link", onClick: signOut, children: "Sign out" })] })) : (_jsxs("div", { className: "auth-actions", children: [_jsx("button", { className: "login-link", onClick: () => showAuth("login"), children: "Log in" }), _jsxs("button", { className: "button button-dark button-small", onClick: () => showAuth("register"), children: ["Get started ", _jsx(ArrowRight, { size: 14 })] })] }))] })] }), _jsx("main", { children: activeView === "discover" ? (_jsxs(_Fragment, { children: [_jsxs("section", { className: "hero", children: [_jsxs("div", { className: "hero-copy", children: [_jsxs("div", { className: "eyebrow", children: [_jsx("span", { className: "live-dot" }), " GOOD THINGS HAPPEN OUT THERE"] }), _jsxs("h1", { children: ["Make room", _jsx("br", {}), "for ", _jsx("em", { children: "the moment." })] }), _jsxs("p", { className: "hero-description", children: ["A front-row seat to the things you love.", _jsx("br", { className: "desktop-break" }), " Find your people, find your plans."] }), _jsxs("button", { className: "button button-lime hero-cta", onClick: () => document.getElementById("discover")?.scrollIntoView({ behavior: "smooth" }), children: ["Find your next thing ", _jsx(ArrowDownRight, { size: 17 })] }), _jsxs("div", { className: "hero-footnote", children: [_jsxs("span", { className: "mini-avatars", children: [_jsx("i", { children: "J" }), _jsx("i", { children: "A" }), _jsx("i", { children: "M" })] }), _jsxs("span", { children: ["Good plans. Great people. ", _jsx("b", { children: "Always." })] })] })] }), _jsxs("div", { className: "hero-art", "aria-label": "A night out under the stars", children: [_jsx("div", { className: "hero-art-grid" }), _jsx("div", { className: "orbit orbit-one" }), _jsx("div", { className: "orbit orbit-two" }), _jsx("span", { className: "art-star star-one", children: "\u2733" }), _jsx("span", { className: "art-star star-two", children: "\u2726" }), _jsx("span", { className: "art-star star-three", children: "\u00B7" }), _jsxs("div", { className: "hero-art-copy", children: [_jsxs("span", { className: "art-kicker", children: [_jsx(Sparkles, { size: 13 }), " YOUR NEXT CORE MEMORY"] }), _jsxs("span", { className: "art-word", children: ["OUT", _jsx("br", {}), _jsx("i", { children: "THERE." })] }), _jsxs("span", { className: "art-caption", children: ["Find your kind of magic ", _jsx(ArrowRight, { size: 13 })] })] }), _jsx("div", { className: "art-coordinate", children: "40\u00B043' N\u00A0 73\u00B059' W" }), _jsx("div", { className: "art-side-note", children: "GOOD THINGS TAKE YOU PLACES" })] }), _jsxs("div", { className: "hero-bottom-line", children: [_jsx("span", { children: "CURATED FOR YOUR CALENDAR" }), _jsx("span", { children: "NEW YORK \u00B7 EVERYWHERE" })] })] }), _jsxs("section", { className: "discover-section section-wrap", id: "discover", children: [_jsxs("div", { className: "section-heading", children: [_jsxs("div", { children: [_jsxs("div", { className: "eyebrow muted-eyebrow", children: [_jsx("span", { className: "heading-dash" }), " THE GOOD STUFF"] }), _jsx("h2", { children: searchOpen || query || category !== "all" ? "Find your kind of fun." : "What sounds like you?" }), _jsx("p", { className: "section-subtitle", children: "A little inspiration for your next out-of-office." })] }), _jsxs("div", { className: "result-count", children: [_jsx("span", { children: total.toString().padStart(2, "0") }), " EVENTS TO GET INTO"] })] }), _jsxs("form", { className: `search-panel ${searchOpen ? "search-panel-open" : ""}`, onSubmit: (event) => { event.preventDefault(); void loadEvents(); }, children: [_jsxs("label", { className: "search-field main-search-field", children: [_jsx(Search, { size: 17 }), _jsx("input", { id: "event-search", value: query, onChange: (event) => setQuery(event.target.value), placeholder: "Artist, event, a feeling...", "aria-label": "Search by event name" })] }), _jsxs("label", { className: "search-field", children: [_jsx(MapPin, { size: 16 }), _jsx("input", { value: venue, onChange: (event) => setVenue(event.target.value), placeholder: "Where?", "aria-label": "Filter by venue" })] }), _jsx("button", { className: "search-submit", type: "submit", "aria-label": "Search events", children: _jsx(ArrowRight, { size: 18 }) }), _jsxs("button", { className: "filter-toggle", type: "button", onClick: () => setSearchOpen((value) => !value), children: [searchOpen ? _jsx(X, { size: 15 }) : _jsx(ChevronDown, { size: 15 }), " ", _jsx("span", { children: "Filters" })] }), searchOpen && (_jsxs("div", { className: "advanced-filters", children: [_jsxs("label", { children: ["FROM", _jsx("input", { type: "date", value: dateFrom, onChange: (event) => setDateFrom(event.target.value) })] }), _jsxs("label", { children: ["TO", _jsx("input", { type: "date", value: dateTo, onChange: (event) => setDateTo(event.target.value) })] }), _jsxs("label", { children: ["MIN PRICE", _jsx("input", { type: "number", min: "0", placeholder: "$0", value: minPrice, onChange: (event) => setMinPrice(event.target.value) })] }), _jsxs("label", { children: ["MAX PRICE", _jsx("input", { type: "number", min: "0", placeholder: "No limit", value: maxPrice, onChange: (event) => setMaxPrice(event.target.value) })] }), _jsx("button", { type: "button", className: "clear-filters", onClick: () => { setDateFrom(""); setDateTo(""); setMinPrice(""); setMaxPrice(""); setQuery(""); setVenue(""); setCategory("all"); }, children: "Clear all" })] }))] }), _jsxs("div", { className: "category-row", children: [_jsx("div", { className: "category-tabs", role: "tablist", "aria-label": "Event category", children: categories.map((item) => (_jsx("button", { role: "tab", "aria-selected": category === item, className: category === item ? "category-chip selected" : "category-chip", onClick: () => applyCategory(item), children: item === "all" ? "Everything" : item }, item))) }), isAdmin && _jsxs("button", { className: "button button-dark create-event-button", onClick: openCreateEvent, children: [_jsx(Plus, { size: 16 }), " Add event"] })] }), loading ? (_jsx("div", { className: "event-grid", "aria-label": "Loading events", children: [1, 2, 3].map((item) => _jsx("div", { className: "event-skeleton" }, item)) })) : events.length ? (_jsx("div", { className: "event-grid", children: events.map((item, index) => (_jsx(EventCard, { item: item, index: index, isAdmin: isAdmin, ticketCount: ticketCounts[item._id] ?? 1, onCountChange: (count) => setTicketCounts((current) => ({ ...current, [item._id]: count })), onBook: () => void bookEvent(item), onEdit: () => openEditEvent(item), onDelete: () => void deleteEvent(item), onAddSeats: () => void addSeats(item) }, item._id))) })) : (_jsxs("div", { className: "empty-events", children: [_jsx("div", { className: "empty-icon", children: _jsx(Compass, { size: 25 }) }), _jsx("h3", { children: "No plans found. Yet." }), _jsx("p", { children: "Try a different search, or clear a filter. Your next great night is out there." }), _jsxs("button", { className: "text-button", onClick: () => { setQuery(""); setVenue(""); setCategory("all"); setDateFrom(""); setDateTo(""); setMinPrice(""); setMaxPrice(""); }, children: ["Show me everything ", _jsx(ArrowRight, { size: 15 })] })] })), heroEvent && events.length > 3 && _jsxs("p", { className: "showing-count", children: ["SHOWING ", events.length, " OF ", total, " GOOD THINGS"] })] })] })) : (_jsxs("section", { className: "bookings-page section-wrap", children: [_jsxs("div", { className: "eyebrow muted-eyebrow", children: [_jsx("span", { className: "heading-dash" }), " YOUR PLANS"] }), _jsxs("div", { className: "booking-title-row", children: [_jsxs("div", { children: [_jsxs("h1", { children: ["Your next ", _jsx("em", { children: "memories." })] }), _jsx("p", { className: "section-subtitle", children: "Every ticket is a story waiting to happen." })] }), _jsxs("button", { className: "button button-dark", onClick: () => setActiveView("discover"), children: ["Find an event ", _jsx(ArrowRight, { size: 15 })] })] }), bookings.length ? (_jsx("div", { className: "booking-list", children: bookings.map((booking) => (_jsx(BookingRow, { booking: booking, onCancel: () => void cancelBooking(booking) }, booking._id))) })) : (_jsxs("div", { className: "empty-events booking-empty", children: [_jsx("div", { className: "empty-icon", children: _jsx(Ticket, { size: 25 }) }), _jsx("h3", { children: "No tickets in your pocket." }), _jsx("p", { children: "Good things are happening soon. Find something worth leaving the house for." }), _jsxs("button", { className: "text-button", onClick: () => setActiveView("discover"), children: ["Explore what's on ", _jsx(ArrowRight, { size: 15 })] })] }))] })) }), _jsxs("footer", { className: "footer", children: [_jsxs("a", { className: "brand footer-brand", href: "#", children: [_jsx("span", { className: "brand-mark", children: _jsx(TicketCheck, { size: 18 }) }), _jsxs("span", { children: ["eventide", _jsx("span", { className: "brand-period", children: "." })] })] }), _jsx("span", { children: "GO MAKE A STORY OUT OF IT." }), _jsx("span", { children: "\u00A9 2025 EVENTIDE STUDIO" })] }), notice && _jsxs("div", { className: "toast", role: "status", children: [_jsx("span", { className: "toast-check", children: _jsx(Check, { size: 14 }) }), notice, _jsx("button", { onClick: () => setNotice(""), "aria-label": "Dismiss notification", children: _jsx(X, { size: 15 }) })] }), authMode && (_jsx("div", { className: "modal-backdrop", role: "presentation", onMouseDown: (event) => { if (event.target === event.currentTarget)
                    setAuthMode(null); }, children: _jsxs("section", { className: "auth-modal modal-card", role: "dialog", "aria-modal": "true", "aria-labelledby": "auth-heading", children: [_jsx("button", { className: "modal-close", onClick: () => setAuthMode(null), "aria-label": "Close", children: _jsx(X, { size: 18 }) }), _jsx("div", { className: "modal-mark", children: _jsx(TicketCheck, { size: 19 }) }), _jsxs("div", { className: "eyebrow muted-eyebrow", children: [_jsx("span", { className: "heading-dash" }), " ", authMode === "register" ? "A GOOD PLACE TO START" : "GOOD TO SEE YOU"] }), _jsx("h2", { id: "auth-heading", children: authMode === "register" ? "Get out there." : "You're on the list." }), _jsx("p", { className: "modal-description", children: authMode === "register" ? "Make an account. Make a plan. Make a memory." : "Pick up right where the good stuff starts." }), _jsxs("form", { className: "stack-form", onSubmit: (event) => void submitAuth(event), children: [authMode === "register" && _jsxs("label", { children: ["Your name", _jsx("input", { autoComplete: "name", value: authName, onChange: (event) => setAuthName(event.target.value), required: true, minLength: 2, maxLength: 100 })] }), _jsxs("label", { children: ["Email address", _jsx("input", { type: "email", autoComplete: "email", value: authEmail, onChange: (event) => setAuthEmail(event.target.value), required: true })] }), _jsxs("label", { children: ["Password", _jsx("input", { type: "password", autoComplete: authMode === "register" ? "new-password" : "current-password", value: authPassword, onChange: (event) => setAuthPassword(event.target.value), required: true, minLength: authMode === "register" ? 10 : 1 })] }), authError && _jsx("p", { className: "form-error", role: "alert", children: authError }), _jsxs("button", { className: "button button-dark modal-submit", disabled: authBusy, children: [authBusy ? "One sec..." : authMode === "register" ? "Create your account" : "Log in", " ", _jsx(ArrowRight, { size: 16 })] })] }), _jsxs("p", { className: "switch-auth", children: [authMode === "register" ? "Already found us?" : "New around here?", " ", _jsx("button", { onClick: () => { setAuthError(""); setAuthMode(authMode === "register" ? "login" : "register"); }, children: authMode === "register" ? "Log in" : "Create an account" })] })] }) })), eventDialog && (_jsx("div", { className: "modal-backdrop", role: "presentation", onMouseDown: (event) => { if (event.target === event.currentTarget)
                    setEventDialog(false); }, children: _jsxs("section", { className: "event-modal modal-card", role: "dialog", "aria-modal": "true", "aria-labelledby": "event-modal-title", children: [_jsx("button", { className: "modal-close", onClick: () => setEventDialog(false), "aria-label": "Close", children: _jsx(X, { size: 18 }) }), _jsxs("div", { className: "eyebrow muted-eyebrow", children: [_jsx("span", { className: "heading-dash" }), " EVENT MANAGEMENT"] }), _jsx("h2", { id: "event-modal-title", children: editingEvent ? "Fine-tune the details." : "Put it on the calendar." }), _jsx("p", { className: "modal-description", children: "Good plans start with the details." }), _jsxs("form", { className: "event-form", onSubmit: (event) => void saveEvent(event), children: [_jsxs("label", { children: ["Event name", _jsx("input", { required: true, minLength: 2, maxLength: 160, value: eventDraft.name, onChange: (event) => setEventDraft({ ...eventDraft, name: event.target.value }) })] }), _jsxs("div", { className: "form-two-col", children: [_jsxs("label", { children: ["Event code", _jsx("input", { required: true, pattern: "[A-Za-z0-9-]+", value: eventDraft.code, onChange: (event) => setEventDraft({ ...eventDraft, code: event.target.value }) })] }), _jsxs("label", { children: ["Category", _jsxs("select", { value: eventDraft.category, onChange: (event) => setEventDraft({ ...eventDraft, category: event.target.value }), children: [categories.slice(1).map((value) => _jsx("option", { value: value, children: capitalize(value) }, value)), _jsx("option", { value: "other", children: "Other" })] })] })] }), _jsxs("label", { children: ["Venue", _jsx("input", { required: true, value: eventDraft.venue, onChange: (event) => setEventDraft({ ...eventDraft, venue: event.target.value }) })] }), _jsxs("div", { className: "form-two-col", children: [_jsxs("label", { children: ["Date & time", _jsx("input", { type: "datetime-local", required: true, value: eventDraft.startsAt, onChange: (event) => setEventDraft({ ...eventDraft, startsAt: event.target.value }) })] }), _jsxs("label", { children: ["Ticket price", _jsx("input", { type: "number", min: "0", step: "0.01", required: true, value: eventDraft.ticketPrice, onChange: (event) => setEventDraft({ ...eventDraft, ticketPrice: event.target.value }) })] })] }), _jsxs("label", { children: ["Available seats", _jsx("input", { type: "number", min: "0", step: "1", required: true, value: eventDraft.seatsAvailable, onChange: (event) => setEventDraft({ ...eventDraft, seatsAvailable: event.target.value }) })] }), _jsxs("label", { children: ["One-liner", _jsx("textarea", { maxLength: 2000, rows: 3, value: eventDraft.description, onChange: (event) => setEventDraft({ ...eventDraft, description: event.target.value }) })] }), _jsxs("button", { className: "button button-dark modal-submit", disabled: adminBusy, children: [adminBusy ? "Saving..." : editingEvent ? "Save changes" : "Publish event", " ", _jsx(ArrowRight, { size: 16 })] })] })] }) }))] }));
}
function EventCard({ item, index, isAdmin, ticketCount, onCountChange, onBook, onEdit, onDelete, onAddSeats }) {
    const started = new Date(item.startsAt).getTime() <= Date.now();
    const soldOut = item.seatsAvailable < 1;
    const palette = palettes[item.category] ?? "rose";
    return (_jsxs("article", { className: "event-card", children: [_jsxs("div", { className: `event-art ${palette}`, children: [_jsxs("div", { className: "event-art-label", children: [_jsx("span", { children: item.code }), _jsx("span", { children: capitalize(item.category) })] }), _jsx("div", { className: "event-art-mark", children: eventGlyphs[item.category] ?? "✧" }), _jsxs("div", { className: "event-art-graphic", children: [_jsx("span", {}), _jsx("span", {}), _jsx("span", {})] }), item.imageUrl && _jsx("img", { className: "event-photo", src: item.imageUrl, alt: "" }), _jsxs("div", { className: "event-art-bottom", children: [_jsx("span", { children: "MAKE A NIGHT OF IT" }), _jsxs("span", { children: ["\u2116 ", String(index + 1).padStart(2, "0")] })] }), isAdmin && _jsxs("div", { className: "admin-card-actions", children: [_jsx("button", { title: "Edit event", onClick: onEdit, children: _jsx("span", { children: "EDIT" }) }), _jsxs("button", { title: "Add seats", onClick: onAddSeats, children: [_jsx(Plus, { size: 13 }), _jsx("span", { children: "SEATS" })] }), _jsx("button", { title: "Delete event", onClick: onDelete, children: _jsx(X, { size: 13 }) })] })] }), _jsxs("div", { className: "event-card-body", children: [_jsxs("div", { className: "event-meta", children: [_jsxs("span", { children: [_jsx(CalendarDays, { size: 14 }), formatDate(item.startsAt, { weekday: "short", month: "short", day: "numeric" })] }), _jsxs("span", { className: "event-time", children: [_jsx(Clock3, { size: 13 }), formatDate(item.startsAt, { hour: "numeric", minute: "2-digit" })] })] }), _jsx("h3", { children: item.name }), _jsxs("div", { className: "event-venue", children: [_jsx(MapPin, { size: 14 }), _jsx("span", { children: item.venue }), _jsx("span", { className: "seat-indicator", children: soldOut ? "SOLD OUT" : `${item.seatsAvailable} LEFT` })] }), item.description && _jsx("p", { className: "event-description", children: item.description }), _jsxs("div", { className: "event-card-bottom", children: [_jsxs("div", { className: "event-price", children: [_jsx("span", { children: "FROM" }), _jsx("strong", { children: formatMoney(item.ticketPrice) })] }), !started && !soldOut ? (_jsxs("div", { className: "book-controls", children: [_jsxs("div", { className: "quantity-control", children: [_jsx("button", { "aria-label": "Remove one ticket", onClick: () => onCountChange(Math.max(1, ticketCount - 1)), children: _jsx(Minus, { size: 12 }) }), _jsx("span", { children: ticketCount }), _jsx("button", { "aria-label": "Add one ticket", onClick: () => onCountChange(Math.min(item.seatsAvailable, ticketCount + 1)), children: _jsx(Plus, { size: 12 }) })] }), _jsxs("button", { className: "book-button", onClick: onBook, "aria-label": `Book ${ticketCount} tickets for ${item.name}`, children: [_jsx(Ticket, { size: 15 }), _jsx("span", { children: "Book" })] })] })) : (_jsx("button", { className: "book-button unavailable", disabled: true, children: started ? "Event started" : "Sold out" }))] })] })] }));
}
function BookingRow({ booking, onCancel }) {
    const canCancel = booking.status === "confirmed" && booking.event && new Date(booking.event.startsAt).getTime() > Date.now();
    return (_jsxs("article", { className: `booking-row ${booking.status === "cancelled" ? "booking-cancelled" : ""}`, children: [_jsx("div", { className: `booking-date-tile ${booking.event ? palettes[booking.event.category] ?? "rose" : "rose"}`, children: booking.event ? _jsxs(_Fragment, { children: [_jsx("span", { children: new Date(booking.event.startsAt).toLocaleDateString("en-US", { month: "short" }).toUpperCase() }), _jsx("strong", { children: new Date(booking.event.startsAt).getDate() }), _jsx("small", { children: new Date(booking.event.startsAt).toLocaleDateString("en-US", { weekday: "short" }).toUpperCase() })] }) : _jsx(Ticket, { size: 21 }) }), _jsxs("div", { className: "booking-main", children: [_jsx("div", { className: "booking-status", children: booking.status === "confirmed" ? _jsxs(_Fragment, { children: [_jsx("span", { className: "status-dot" }), " CONFIRMED"] }) : _jsxs(_Fragment, { children: [_jsx("span", { className: "status-dot cancelled-dot" }), " CANCELLED"] }) }), _jsx("h3", { children: booking.event?.name ?? "Event no longer available" }), _jsxs("p", { children: [_jsx(MapPin, { size: 13 }), " ", booking.event?.venue ?? "Venue unavailable", " ", _jsx("span", { className: "booking-separator", children: "\u00B7" }), " ", _jsx(Ticket, { size: 13 }), " ", booking.tickets, " ", booking.tickets === 1 ? "ticket" : "tickets"] })] }), _jsxs("div", { className: "booking-cost", children: [_jsxs("span", { children: ["BOOKED ", formatDate(booking.bookedAt, { year: "numeric" })] }), _jsx("strong", { children: formatMoney(booking.totalPrice) })] }), canCancel && _jsx("button", { className: "cancel-button", onClick: onCancel, children: "Cancel booking" }), booking.status === "cancelled" && _jsx("span", { className: "cancelled-label", children: "CANCELLED" })] }));
}
function toLocalDateTime(value) {
    const date = new Date(value);
    date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
    return date.toISOString().slice(0, 16);
}
function capitalize(value) {
    return value.charAt(0).toUpperCase() + value.slice(1);
}
export default App;
