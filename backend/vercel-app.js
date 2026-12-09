import "dotenv/config";
import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";

import mongoose from "mongoose";

import adminRoutes from "./routes/adminRoutes.js";
import { protectDemo } from "./middleware/demoSession.js";

import authRoutes from "./routes/authRoutes.js";
import productRoutes from "./routes/productRoutes.js";
import commerceRoutes from "./routes/commerceRoutes.js";
import communityRoutes from "./routes/communityRoutes.js";
import reviewRoutes from "./routes/reviewRoutes.js";

import { notFound } from "./middleware/notFound.js";
import { errorHandler } from "./middleware/errorHandler.js";

const app = express();

app.use(cookieParser());

app.use(cors({
    origin:
        process.env.FRONTEND_ORIGIN ||
        "http://localhost:5173",

    credentials: true
}));

let connection;
app.disable("x-powered-by");
app.use("/api", async (_req, res, next) => {
    const uri = process.env.MONGO_URI || process.env.MONGODB_URI;
    if (!uri || !process.env.JWT_SECRET) {
        return res.status(503).json({ message: "UniTrade backend is not configured yet" });
    }
    try {
        connection ??= mongoose.connect(uri, { autoIndex: false, autoCreate: false, serverSelectionTimeoutMS: 8000 }).catch(error => {
            connection = undefined;
            throw error;
        });
        await connection;
        next();
    } catch {
        res.status(503).json({ message: "UniTrade database is temporarily unavailable" });
    }
});
app.use("/api", protectDemo);
app.use("/api/admin", adminRoutes);
app.use("/api/auth", authRoutes);

app.use("/api/products", productRoutes);

app.use(
    "/api/commerce",
    express.json({ limit: "8kb" }),
    commerceRoutes
);

app.use(
    "/api/community",
    express.json({ limit: "16kb" }),
    communityRoutes
);

app.use(
    "/api/reviews",
    express.json({ limit: "16kb" }),
    reviewRoutes
);

app.use("/api", notFound);

app.use(errorHandler);
export default app;
