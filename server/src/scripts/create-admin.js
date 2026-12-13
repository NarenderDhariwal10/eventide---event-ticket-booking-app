import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import { fileURLToPath } from "node:url";
import { connectDatabase } from "../config/database.js";
import { User } from "../models/User.js";

dotenv.config({ path: fileURLToPath(new URL("../../../.env", import.meta.url)) });
async function main() {
    const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
    if (!ADMIN_NAME || !ADMIN_EMAIL || !ADMIN_PASSWORD || ADMIN_PASSWORD.length < 10) {
        throw new Error("Set ADMIN_NAME, ADMIN_EMAIL, and an ADMIN_PASSWORD of at least 10 characters in .env.");
    }
    await connectDatabase();
    const email = ADMIN_EMAIL.trim().toLowerCase();
    if (await User.exists({ email })) {
        throw new Error(`An account already exists for ${email}; no role was changed.`);
    }
    const user = await User.create({
        name: ADMIN_NAME.trim(),
        email,
        passwordHash: await bcrypt.hash(ADMIN_PASSWORD, 12),
        role: "admin"
    });
    console.log(`Administrator created: ${user.email}`);
    await User.db.close();
}
main().catch(async (error) => {
    console.error("Could not create administrator.", error);
    await User.db.close();
    process.exitCode = 1;
});
