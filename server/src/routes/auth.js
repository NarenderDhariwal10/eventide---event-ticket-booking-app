import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { User } from "../models/User.js";
import { asyncHandler, HttpError } from "../middleware/errors.js";
import { issueToken } from "../middleware/auth.js";
const router = Router();
const credentialsSchema = z.object({
    name: z.string().trim().min(2).max(100),
    email: z.string().trim().email().max(254),
    password: z.string().min(10).max(128)
});
const loginSchema = z.object({
    email: z.string().trim().email().max(254),
    password: z.string().min(1).max(128)
});
router.post("/register", asyncHandler(async (req, res) => {
    const input = credentialsSchema.parse(req.body);
    const email = input.email.toLowerCase();
    if (await User.exists({ email })) {
        throw new HttpError(409, "An account with this email already exists.");
    }
    const user = await User.create({
        name: input.name,
        email,
        passwordHash: await bcrypt.hash(input.password, 12),
        role: "user"
    });
    res.status(201).json({
        user: { id: user.id, name: user.name, email: user.email, role: user.role },
        token: issueToken(user)
    });
}));
router.post("/login", asyncHandler(async (req, res) => {
    const input = loginSchema.parse(req.body);
    const user = await User.findOne({ email: input.email.toLowerCase() }).select("+passwordHash");
    if (!user || !(await bcrypt.compare(input.password, user.passwordHash))) {
        throw new HttpError(401, "Email or password is incorrect.");
    }
    res.json({
        user: { id: user.id, name: user.name, email: user.email, role: user.role },
        token: issueToken(user)
    });
}));
export default router;
