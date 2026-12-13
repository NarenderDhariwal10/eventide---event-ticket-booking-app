import mongoose from "mongoose";
const { Schema, model, models } = mongoose;
export const eventCategories = ["concert", "conference", "sports", "theatre", "festival", "other"];
const eventSchema = new Schema({
    code: { type: String, required: true, unique: true, uppercase: true, trim: true, maxlength: 32 },
    name: { type: String, required: true, trim: true, maxlength: 160 },
    venue: { type: String, required: true, trim: true, maxlength: 160 },
    category: { type: String, enum: eventCategories, required: true },
    startsAt: { type: Date, required: true, index: true },
    ticketPrice: { type: Number, required: true, min: 0 },
    seatsAvailable: { type: Number, required: true, min: 0, validate: Number.isInteger },
    description: { type: String, default: "", trim: true, maxlength: 2000 },
    imageUrl: { type: String, default: "", trim: true, maxlength: 500 }
}, { timestamps: true });
eventSchema.index({ startsAt: 1, category: 1 });
export const Event = models.Event ?? model("Event", eventSchema);
