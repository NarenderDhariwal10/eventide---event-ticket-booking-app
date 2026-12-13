import { Router } from "express";
import { z } from "zod";
import { Event, eventCategories } from "../models/Event.js";
import { Booking } from "../models/Booking.js";
import { authenticate, requireAdmin } from "../middleware/auth.js";
import { asyncHandler, HttpError } from "../middleware/errors.js";
const router = Router();
const eventSchema = z.object({
    code: z.string().trim().min(2).max(32).regex(/^[a-zA-Z0-9-]+$/).transform((value) => value.toUpperCase()),
    name: z.string().trim().min(2).max(160),
    venue: z.string().trim().min(2).max(160),
    category: z.enum(eventCategories),
    startsAt: z.coerce.date(),
    ticketPrice: z.number().finite().min(0),
    seatsAvailable: z.number().int().min(0),
    description: z.string().trim().max(2000).optional(),
    imageUrl: z.string().trim().max(500).url().or(z.literal("")).optional()
});
router.get("/", asyncHandler(async (_req, res) => {
    const events = await Event.find({ startsAt: { $gt: new Date() } }).sort({ startsAt: 1 }).limit(100);
    res.json({ events });
}));
router.get("/search", asyncHandler(async (req, res) => {
    const query = req.query;
    const filters = { startsAt: { $gt: new Date() } };
    if (typeof query.name === "string" && query.name.trim()) {
        filters.name = { $regex: escapeRegex(query.name.trim()), $options: "i" };
    }
    if (typeof query.venue === "string" && query.venue.trim()) {
        filters.venue = { $regex: escapeRegex(query.venue.trim()), $options: "i" };
    }
    if (typeof query.category === "string" && eventCategories.includes(query.category)) {
        filters.category = query.category;
    }
    if (typeof query.from === "string" || typeof query.to === "string") {
        const startsAt = filters.startsAt;
        if (typeof query.from === "string") {
            const from = new Date(query.from);
            if (Number.isNaN(from.getTime()))
                throw new HttpError(400, "The start date filter is invalid.");
            startsAt.$gte = from;
        }
        if (typeof query.to === "string") {
            const to = new Date(query.to);
            if (Number.isNaN(to.getTime()))
                throw new HttpError(400, "The end date filter is invalid.");
            startsAt.$lte = to;
        }
    }
    const price = {};
    if (query.minPrice !== undefined)
        price.$gte = parsePrice(query.minPrice, "Minimum price");
    if (query.maxPrice !== undefined)
        price.$lte = parsePrice(query.maxPrice, "Maximum price");
    if (Object.keys(price).length)
        filters.ticketPrice = price;
    const page = parsePositiveInteger(query.page, 1, "Page");
    const limit = Math.min(parsePositiveInteger(query.limit, 12, "Limit"), 50);
    const [events, total] = await Promise.all([
        Event.find(filters).sort({ startsAt: 1 }).skip((page - 1) * limit).limit(limit),
        Event.countDocuments(filters)
    ]);
    res.json({ events, total, page, pages: Math.ceil(total / limit) });
}));
router.post("/", authenticate, requireAdmin, asyncHandler(async (req, res) => {
    const input = eventSchema.parse(req.body);
    const event = await Event.create(input);
    res.status(201).json({ event });
}));
router.put("/:id", authenticate, requireAdmin, asyncHandler(async (req, res) => {
    const input = eventSchema.partial().parse(req.body);
    const event = await Event.findByIdAndUpdate(req.params.id, input, { new: true, runValidators: true });
    if (!event)
        throw new HttpError(404, "Event not found.");
    res.json({ event });
}));
router.delete("/:id", authenticate, requireAdmin, asyncHandler(async (req, res) => {
    const event = await Event.findByIdAndDelete(req.params.id);
    if (!event)
        throw new HttpError(404, "Event not found.");
    res.status(204).end();
}));
router.post("/:id/add-seats", authenticate, requireAdmin, asyncHandler(async (req, res) => {
    const input = z.object({ seats: z.number().int().min(1) }).parse(req.body);
    const event = await Event.findByIdAndUpdate(req.params.id, { $inc: { seatsAvailable: input.seats } }, { new: true, runValidators: true });
    if (!event)
        throw new HttpError(404, "Event not found.");
    res.json({ event });
}));
router.post("/:id/book", authenticate, asyncHandler(async (req, res) => {
    const input = z.object({ tickets: z.number().int().min(1) }).parse(req.body);
    const session = await Event.startSession();
    let booking;
    try {
        await session.withTransaction(async () => {
            const event = await Event.findById(req.params.id).session(session);
            if (!event)
                throw new HttpError(404, "Event not found.");
            if (event.startsAt <= new Date())
                throw new HttpError(409, "This event has already started.");
            const updated = await Event.findOneAndUpdate({ _id: event._id, startsAt: { $gt: new Date() }, seatsAvailable: { $gte: input.tickets } }, { $inc: { seatsAvailable: -input.tickets } }, { new: true, session });
            if (!updated)
                throw new HttpError(409, "Not enough seats are available for this booking.");
            const [created] = await Booking.create([{
                    user: req.user.id,
                    event: updated._id,
                    tickets: input.tickets,
                    totalPrice: Math.round(updated.ticketPrice * input.tickets * 100) / 100
                }], { session });
            booking = created;
        });
    }
    finally {
        await session.endSession();
    }
    res.status(201).json({ booking });
}));
function escapeRegex(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function parsePrice(value, label) {
    const parsed = Number(value);
    if (!Number.isFinite(parsed) || parsed < 0)
        throw new HttpError(400, `${label} must be a non-negative number.`);
    return parsed;
}
function parsePositiveInteger(value, fallback, label) {
    if (value === undefined)
        return fallback;
    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed < 1)
        throw new HttpError(400, `${label} must be a positive whole number.`);
    return parsed;
}
export default router;
