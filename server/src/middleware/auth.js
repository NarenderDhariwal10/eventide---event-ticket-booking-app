import jwt from "jsonwebtoken";
import { User } from "../models/User.js";
export function jwtSecret() {
    const secret = process.env.JWT_SECRET;
    if (!secret && process.env.NODE_ENV === "production") {
        throw new Error("JWT_SECRET must be set in production.");
    }
    return secret ?? "local-development-secret-change-me";
}
export function issueToken(user) {
    return jwt.sign({ role: user.role, name: user.name, email: user.email }, jwtSecret(), { subject: String(user._id), expiresIn: "12h" });
}
export async function authenticate(req, res, next) {
    const [scheme, token] = (req.header("authorization") ?? "").split(" ");
    if (scheme !== "Bearer" || !token) {
        res.status(401).json({ message: "A valid bearer token is required." });
        return;
    }
    let payload;
    try {
        payload = jwt.verify(token, jwtSecret());
    }
    catch {
        res.status(401).json({ message: "Invalid or expired token." });
        return;
    }
    if (typeof payload !== "object" || !payload.sub) {
        res.status(401).json({ message: "Invalid or expired token." });
        return;
    }
    try {
        const user = await User.findById(payload.sub).select("name email role");
        if (!user) {
            res.status(401).json({ message: "Invalid or expired token." });
            return;
        }
        req.user = {
            id: user.id,
            role: user.role,
            name: user.name,
            email: user.email
        };
        next();
    }
    catch (error) {
        next(error);
    }
}
export function requireAdmin(req, res, next) {
    if (req.user?.role !== "admin") {
        res.status(403).json({ message: "Administrator access is required." });
        return;
    }
    next();
}
