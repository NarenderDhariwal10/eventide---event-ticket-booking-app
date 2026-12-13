import mongoose from "mongoose";
const { Schema, model, models } = mongoose;
const bookingSchema = new Schema({
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    event: { type: Schema.Types.ObjectId, ref: "Event", required: true },
    tickets: { type: Number, required: true, min: 1, validate: Number.isInteger },
    totalPrice: { type: Number, required: true, min: 0 },
    bookedAt: { type: Date, required: true, default: Date.now },
    status: { type: String, enum: ["confirmed", "cancelled"], required: true, default: "confirmed" }
}, { timestamps: true });
bookingSchema.index({ user: 1, bookedAt: -1 });
export const Booking = models.Booking ?? model("Booking", bookingSchema);
