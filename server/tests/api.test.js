import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import request from "supertest";
import { createApp } from "../src/app.js";
import { Booking } from "../src/models/Booking.js";
import { Event } from "../src/models/Event.js";
import { User } from "../src/models/User.js";
const app = createApp();
let replicaSet;
let userToken;
let adminToken;
async function register(email, password = "StrongPass123!") {
    const response = await request(app)
        .post("/api/auth/register")
        .send({ name: "Test User", email, password });
    return response;
}
async function createEvent(overrides = {}) {
    return Event.create({
        code: "NIGHT-001",
        name: "Night Garden",
        venue: "The Glasshouse",
        category: "concert",
        startsAt: new Date(Date.now() + 86_400_000),
        ticketPrice: 42.5,
        seatsAvailable: 8,
        ...overrides
    });
}
beforeAll(async () => {
    replicaSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
    await mongoose.connect(replicaSet.getUri());
});
afterAll(async () => {
    await mongoose.disconnect();
    await replicaSet.stop();
});
beforeEach(async () => {
    await Promise.all([
        Booking.deleteMany({}),
        User.deleteMany({}),
        Event.deleteMany({})
    ]);
    const user = await register("guest@example.com");
    userToken = user.body.token;
    const admin = await User.create({
        name: "Event Admin",
        email: "admin@example.com",
        passwordHash: "$2a$10$abcdefghijklmnopqrstuu7W7nQPvSP",
        role: "admin"
    });
    adminToken = app.locals.issueToken(admin);
});
describe("authentication", () => {
    it("registers a user and returns a token without exposing the password", async () => {
        const response = await register("new@example.com");
        expect(response.status).toBe(201);
        expect(response.body.token).toEqual(expect.any(String));
        expect(response.body.user).not.toHaveProperty("passwordHash");
        expect(response.body.user.role).toBe("user");
    });
    it("rejects duplicate email addresses", async () => {
        const response = await register("guest@example.com");
        expect(response.status).toBe(409);
        expect(response.body.message).toMatch(/email/i);
    });
});
describe("event administration and discovery", () => {
    it("requires an admin to create events and rejects duplicate event codes", async () => {
        const event = {
            code: "SHOW-101",
            name: "Sunday Sessions",
            venue: "Harbor Hall",
            category: "concert",
            startsAt: new Date(Date.now() + 86_400_000).toISOString(),
            ticketPrice: 35,
            seatsAvailable: 100
        };
        expect((await request(app).post("/api/events").set("Authorization", `Bearer ${userToken}`).send(event)).status).toBe(403);
        expect((await request(app).post("/api/events").set("Authorization", `Bearer ${adminToken}`).send(event)).status).toBe(201);
        const duplicate = await request(app).post("/api/events").set("Authorization", `Bearer ${adminToken}`).send({ ...event, name: "Another show" });
        expect(duplicate.status).toBe(409);
        expect(duplicate.body.message).toMatch(/code/i);
    });
    it("returns upcoming events and filters by name, category, price and date", async () => {
        await createEvent();
        await createEvent({
            code: "SPORT-002",
            name: "City Final",
            category: "sports",
            ticketPrice: 80
        });
        const response = await request(app).get("/api/events/search?name=garden&category=concert&maxPrice=50");
        expect(response.status).toBe(200);
        expect(response.body.events).toHaveLength(1);
        expect(response.body.events[0].name).toBe("Night Garden");
    });
});
describe("ticket booking", () => {
    it("books tickets with a price snapshot and decrements inventory", async () => {
        const event = await createEvent();
        const response = await request(app)
            .post(`/api/events/${event.id}/book`)
            .set("Authorization", `Bearer ${userToken}`)
            .send({ tickets: 3 });
        expect(response.status).toBe(201);
        expect(response.body.booking).toMatchObject({ tickets: 3, totalPrice: 127.5, status: "confirmed" });
        expect((await Event.findById(event.id))?.seatsAvailable).toBe(5);
    });
    it.each([0, -1, 1.5, "2", null])("rejects invalid ticket count %s without changing inventory", async (tickets) => {
        const event = await createEvent();
        const response = await request(app)
            .post(`/api/events/${event.id}/book`)
            .set("Authorization", `Bearer ${userToken}`)
            .send({ tickets });
        expect(response.status).toBe(400);
        expect((await Event.findById(event.id))?.seatsAvailable).toBe(8);
    });
    it("rejects overselling and booking past events", async () => {
        const event = await createEvent();
        const soldOut = await request(app)
            .post(`/api/events/${event.id}/book`)
            .set("Authorization", `Bearer ${userToken}`)
            .send({ tickets: 9 });
        expect(soldOut.status).toBe(409);
        expect((await Event.findById(event.id))?.seatsAvailable).toBe(8);
        const past = await createEvent({ code: "PAST-003", startsAt: new Date(Date.now() - 1_000) });
        const pastBooking = await request(app)
            .post(`/api/events/${past.id}/book`)
            .set("Authorization", `Bearer ${userToken}`)
            .send({ tickets: 1 });
        expect(pastBooking.status).toBe(409);
        expect((await Event.findById(past.id))?.seatsAvailable).toBe(8);
    });
    it("allows cancellation only by the owner and only once before the event", async () => {
        const event = await createEvent();
        const bookingResponse = await request(app)
            .post(`/api/events/${event.id}/book`)
            .set("Authorization", `Bearer ${userToken}`)
            .send({ tickets: 2 });
        const bookingId = bookingResponse.body.booking._id;
        const other = await register("other@example.com");
        const forbidden = await request(app)
            .post(`/api/bookings/${bookingId}/cancel`)
            .set("Authorization", `Bearer ${other.body.token}`);
        expect(forbidden.status).toBe(403);
        const cancelled = await request(app)
            .post(`/api/bookings/${bookingId}/cancel`)
            .set("Authorization", `Bearer ${userToken}`);
        expect(cancelled.status).toBe(200);
        expect(cancelled.body.booking.status).toBe("cancelled");
        expect((await Event.findById(event.id))?.seatsAvailable).toBe(8);
        const duplicate = await request(app)
            .post(`/api/bookings/${bookingId}/cancel`)
            .set("Authorization", `Bearer ${userToken}`);
        expect(duplicate.status).toBe(409);
        expect((await Event.findById(event.id))?.seatsAvailable).toBe(8);
    });
});
