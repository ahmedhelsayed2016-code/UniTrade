import { HttpError } from "../services/httpError.js";

export function errorHandler(err, req, res, next) {
    if (res.headersSent) {
        return next(err);
    }

    if (err instanceof HttpError) {
        return res.status(err.status).json({
            message: err.message
        });
    }

    if (err.type === "entity.too.large") {
        return res.status(413).json({
            message: "Request size is too large."
        });
    }

    if (err.type === "entity.parse.failed") {
        return res.status(400).json({
            message: "Invalid JSON data."
        });
    }

    if (err.name === "ValidationError") {
        return res.status(400).json({
            message: "Invalid input data."
        });
    }

    if (err.name === "CastError") {
        return res.status(400).json({
            message: "Invalid ID or data type."
        });
    }

    if (err.code === 11000) {
        return res.status(409).json({
            message: "This value already exists."
        });
    }

    console.error(err);

    return res.status(500).json({
        message: "Internal server error."
    });
}