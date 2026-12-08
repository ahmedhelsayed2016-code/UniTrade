import "dotenv/config";
import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import { fileURLToPath } from "node:url";

import connectDB from "./config/db.js";

import {
    isCloudinaryConfigured
} from "./config/cloudinary.js";

import {
    localMailEnabled,
    outboxPath
} from "./config/mail.js";

import Admin from "./models/Admin.js";
import adminRoutes from "./routes/adminRoutes.js";
import Student from "./models/Student.js";
import Product from "./models/Product.js";
import PurchaseRequest from "./models/PurchaseRequest.js";
import Report from "./models/Report.js";
import Review from "./models/Review.js";

import authRoutes from "./routes/authRoutes.js";
import productRoutes from "./routes/productRoutes.js";
import commerceRoutes from "./routes/commerceRoutes.js";
import communityRoutes from "./routes/communityRoutes.js";
import reviewRoutes from "./routes/reviewRoutes.js";

import { notFound } from "./middleware/notFound.js";
import { errorHandler } from "./middleware/errorHandler.js";

import { protectDemo } from "./middleware/demoSession.js";

if (!process.env.JWT_SECRET) {
    throw new Error(
        "Set JWT_SECRET in backend/.env before starting the server"
    );
}

if (!isCloudinaryConfigured()) {
    console.warn(
        "Cloudinary is not configured: new image uploads will fail."
    );
}

let dbInitPromise;

const ensureDatabaseReady = () => {
    if (!dbInitPromise) {
        dbInitPromise = connectDB()
            .then(() =>
                Promise.all([
                    Admin.init(),
                    Student.init(),
                    Product.init(),
                    PurchaseRequest.init(),
                    Report.init(),
                    Review.init()
                ])
            )
            .catch((err) => {
                dbInitPromise = null;
                throw err;
            });
    }
    return dbInitPromise;
};

const app = express();

app.use(cookieParser());

const allowedOrigins = [
    "http://localhost:5173",
    ...(process.env.FRONTEND_ORIGIN
        ? process.env.FRONTEND_ORIGIN.split(",").map((url) =>
            url.trim().replace(/\/$/, "")
        )
        : [])
];

app.use(
    cors({
        origin: (origin, callback) => {
            if (!origin || allowedOrigins.includes(origin)) {
                return callback(null, true);
            }
            return callback(new Error("Not allowed by CORS"));
        },
        credentials: true
    })
);

app.use(async (req, res, next) => {
    try {
        await ensureDatabaseReady();
        next();
    } catch (error) {
        next(error);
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

if (process.env.VERCEL) {
    app.get("/", (req, res) => {
        res.json({ message: "UniTrade API is running" });
    });
} else {
    const frontendFolder = fileURLToPath(
        new URL("../frontend/dist/", import.meta.url)
    );
    app.use(express.static(frontendFolder));
}

app.use(errorHandler);

if (!process.env.VERCEL) {
    await ensureDatabaseReady();

    const port = process.env.PORT || 5000;

    app.listen(
        port,
        localMailEnabled() ? "127.0.0.1" : undefined,
        () => {
            console.log(
                `Server listening on http://localhost:${port}`
            );

            if (localMailEnabled()) {
                console.log(
                    `Development email outbox: ${outboxPath()}`
                );
            }
        }
    );
}

export default app;