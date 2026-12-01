import "dotenv/config";
import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import { fileURLToPath } from "node:url";
import connectDB from "./config/db.js";
import Student from "./models/Student.js";
import authRoutes from "./routes/authRoutes.js";
import { localMailEnabled, outboxPath } from "./config/mail.js";

import productRoutes from "./routes/productRoutes.js";
import categoryRoutes from "./routes/categoryRoutes.js";
import cartRoutes from "./routes/cartRoutes.js";
import purchaseRoutes from "./routes/purchaseRequestRoutes.js";
import sellerRoutes from "./routes/sellerRoutes.js";
import moderationRoutes from "./routes/moderationRoutes.js";
import favoriteRoutes from "./routes/favoriteRoutes.js";
import { marketErrors } from "./services/market.js";
import { seedCategories } from "./models/Category.js";
import Product from "./models/Product.js";
import ProductImage from "./models/ProductImage.js";
import Cart from "./models/Cart.js";
import PurchaseRequest from "./models/PurchaseRequest.js";
import SellerRating from "./models/SellerRating.js";
import Report from "./models/Report.js";
import Favorite from "./models/Favorite.js";

const app = express();

app.use(cookieParser());
app.use(cors({
    origin: process.env.FRONTEND_ORIGIN || "http://localhost:5173",
    credentials: true
}));

// Cookie authentication: reject cross-origin state-changing browser requests.
app.use("/api", (req,res,next) => {
    if (["GET","HEAD","OPTIONS"].includes(req.method)) return next();
    const origin = req.get("Origin");
    const allowed = process.env.FRONTEND_ORIGIN || "http://localhost:5173";
    const own = `${req.protocol}://${req.get("host")}`;
    if (origin && origin !== allowed && origin !== own) return res.status(403).json({message:"Origin not allowed."});
    next();
});
app.use("/api/auth", authRoutes);
app.use("/api/products", productRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/purchases", purchaseRoutes);
app.use("/api/sellers", sellerRoutes);
app.use("/api/moderation", moderationRoutes);
app.use("/api/favorites", favoriteRoutes);
app.use("/api", (req,res) => res.status(404).json({message:"API endpoint not found."}));
app.use(marketErrors);

const frontendFolder = fileURLToPath(new URL("../frontend/dist/", import.meta.url));
app.use(express.static(frontendFolder));

if (!process.env.JWT_SECRET) {
    throw new Error("Set JWT_SECRET in backend/.env before starting the server");
}

await connectDB();
await Promise.all([Student, Product, ProductImage, Cart, PurchaseRequest, SellerRating, Report, Favorite].map(model => model.init()));
await seedCategories();

const port = process.env.PORT || 5000;
// Keep the local mail outbox on the loopback interface.
app.listen(port, localMailEnabled() ? "127.0.0.1" : undefined, () => {
    console.log(`Server listening on http://localhost:${port}`);
    if (localMailEnabled()) console.log(`Development email outbox: ${outboxPath()}`);
});
