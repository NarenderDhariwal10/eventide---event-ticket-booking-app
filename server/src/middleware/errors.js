import { ZodError } from "zod";
export class HttpError extends Error {
    status;
    constructor(status, message) {
        super(message);
        this.status = status;
        this.name = "HttpError";
    }
}
export const asyncHandler = (handler) => (req, res, next) => {
    void handler(req, res).catch(next);
};
export const errorHandler = (error, _req, res, _next) => {
    if (error instanceof HttpError) {
        res.status(error.status).json({ message: error.message });
        return;
    }
    if (error instanceof ZodError) {
        res.status(400).json({
            message: "Please check the provided details.",
            errors: error.issues.map((issue) => ({ field: issue.path.join("."), message: issue.message }))
        });
        return;
    }
    if (error?.code === 11000) {
        const field = Object.keys(error.keyPattern ?? {})[0] ?? "value";
        const label = field === "email" ? "Email" : field === "code" ? "Event code" : field;
        res.status(409).json({ message: `${label} already exists.` });
        return;
    }
    if (error?.name === "ValidationError") {
        res.status(400).json({ message: error.message });
        return;
    }
    console.error(error);
    res.status(500).json({ message: "An unexpected server error occurred." });
};
