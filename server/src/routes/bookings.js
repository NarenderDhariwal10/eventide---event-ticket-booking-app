import { Router } from "express";
import { Booking } from "../models/Booking.js";
import { Event } from "../models/Event.js";
import { authenticate } from "../middleware/auth.js";
import { asyncHandler, HttpError } from "../middleware/errors.js";
const router = Router();
router.use(authenticate);
router.get("/me", asyncHandler(async (req, res) => {
    const bookings = await Booking.find({ user: req.user.id })
        .populate("event", "code name venue category startsAt imageUrl")
        .sort({ bookedAt: -1 });
    res.json({ bookings });
}));
router.post("/:id/cancel", asyncHandler(async (req, res) => {
    const session = await Booking.startSession();
    let booking;
    try {
        await session.withTransaction(async () => {
            const current = await Booking.findById(req.params.id).session(session);
            if (!current)
                throw new HttpError(404, "Booking not found.");
            if (String(current.user) !== req.user.id)
                throw new HttpError(403, "You can only cancel your own bookings.");
            if (current.status === "cancelled")
                throw new HttpError(409, "This booking has already been cancelled.");
            const event = await Event.findById(current.event).session(session);
            if (!event)
                throw new HttpError(404, "The event for this booking no longer exists.");
            if (event.startsAt <= new Date())
                throw new HttpError(409, "Bookings cannot be cancelled after the event starts.");
            const updated = await Booking.findOneAndUpdate({ _id: current._id, user: req.user.id, status: "confirmed" }, { $set: { status: "cancelled" } }, { new: true, session });
            if (!updated)
                throw new HttpError(409, "This booking has already been cancelled.");
            await Event.updateOne({ _id: event._id }, { $inc: { seatsAvailable: current.tickets } }, { session });
            booking = updated;
        });
    }
    finally {
        await session.endSession();
    }
    res.json({ booking });
}));
export default router;
