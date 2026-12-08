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
import { protectDemo } from "./middleware/demoSession.js";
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

const app = express();

app.use(cookieParser());

app.use(cors({
    origin:
        process.env.FRONTEND_ORIGIN ||
        "http://localhost:5173",

    credentials: true
}));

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

const frontendFolder = fileURLToPath(
    new URL("../frontend/dist/", import.meta.url)
);

app.use(express.static(frontendFolder));

app.use(errorHandler);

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

await connectDB();

await Promise.all([
    Admin.init(),
    Student.init(),
    Product.init(),
    PurchaseRequest.init(),
    Report.init(),
    Review.init()
]);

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