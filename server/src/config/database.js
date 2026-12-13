import mongoose from "mongoose";
import dns from "dns";
import dotenv from "dotenv";

dotenv.config();
dns.setServers(['1.1.1.1', '8.8.8.8']);

export async function connectDatabase(uri = process.env.MONGODB_URI) {
    if (!uri) {
        throw new Error("MONGODB_URI is required to connect to MongoDB.");
    }
    await mongoose.connect(uri);
}
