import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { Writable } from "node:stream";
import express from "express";
import cookieParser from "cookie-parser";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import sharp from "sharp";
import cloudinary from "../config/cloudinary.js";
import Admin from "../models/Admin.js";
import Student from "../models/Student.js";
import Product from "../models/Product.js";
import Report from "../models/Report.js";
import PurchaseRequest from "../models/PurchaseRequest.js";
import Review, { sellerRatingSummaries } from "../models/Review.js";
import adminRoutes from "../routes/adminRoutes.js";
import authRoutes from "../routes/authRoutes.js";
import { errorHandler } from "../middleware/errorHandler.js";
import { notFound } from "../middleware/notFound.js";
import { resources } from "../services/adminReadService.js";
import { listOptions } from "../validators/adminValidation.js";

test("bounded admin queries accept only declared scalar filters and literal search", () => {
    const config = resources.products;
    const options = listOptions({ search: "a.*", limit: "2", sort: "price-asc" }, config);
    assert.equal(options.filter.$or[0].title.test("abcd"), false);
    assert.equal(options.filter.$or[0].title.test("a.*"), true);
    for (const query of [{ limit: "101" }, { page: "-1" }, { seller: "bad" }, { status: {} }, { $where: "x" }, { sort: "constructor" }]) {
        assert.throws(() => listOptions(query, config), { status: 400 });
    }
});

const port = process.env.UNITRADE_TEST_REPLICA_PORT;
test("admin management HTTP workflows on a disposable loopback replica database", { skip: !port }, async t => {
    assert.match(port, /^\d{1,5}$/);
    const database = "unitrade_stage3_test_" + randomBytes(12).toString("hex");
    await mongoose.connect("mongodb://127.0.0.1:" + port + "/?directConnection=true", { dbName: database });
    t.after(async () => {
        if (mongoose.connection.name === database) await mongoose.connection.dropDatabase();
        await mongoose.disconnect();
    });
    await Promise.all(Object.values(resources).map(({ model }) => model.init()));
    process.env.JWT_SECRET = randomBytes(32).toString("hex");
    const password = randomBytes(18).toString("hex");
    const sampleAdmin = { firstName: "Test", lastName: "Manager", email: "root@example.test", username: "root", password };
    const root = await Admin.create(sampleAdmin);
    const signed = (id, extra) => "token=" + jwt.sign({ id, ...extra }, process.env.JWT_SECRET);
    const adminCookie = signed(root.id, { accountType: "admin", sessionVersion: 0 });
    const app = express();
    app.use(cookieParser());
    app.use("/api/admin", adminRoutes);
    app.use("/api/auth", authRoutes);
    app.use("/api", notFound);
    app.use(errorHandler);
    const server = await new Promise(resolve => {
        const listener = app.listen(0, "127.0.0.1", () => resolve(listener));
    });
    t.after(() => new Promise(resolve => server.close(resolve)));
    async function api(method, path, body, status = 200, cookie = adminCookie) {
        const res = await fetch("http://127.0.0.1:" + server.address().port + "/api/" + path, {
            method, headers: { cookie, "content-type": "application/json" }, body: body && JSON.stringify(body)
        });
        const text = await res.text();
        assert.equal(res.status, status, method + " " + path + " " + (res.ok ? "" : text));
        return text && JSON.parse(text);
    }

    const second = await api("POST", "admin/admins", { ...sampleAdmin, email: "other@example.test", username: "other" }, 201);
    assert.equal(second.password, undefined);
    await api("DELETE", "admin/admins/" + root.id, undefined, 409);
    await api("PATCH", "admin/admins/" + root.id, { suspended: true }, 409);
    await api("POST", "admin/admins", sampleAdmin, 409);
    await api("PATCH", "admin/admins/" + root.id + "/password", { password }, 404);
    await api("PATCH", "admin/settings", { firstName: "Updated" });
    assert.equal((await Admin.findById(root.id)).firstName, "Updated");
    const newPassword = randomBytes(18).toString("hex");
    await api("PATCH", "admin/admins/" + second._id + "/password", { password: newPassword }, 404);
    await api("PATCH", "admin/admins/" + second._id, { password: newPassword }, 400);
    assert.ok(await (await Admin.findById(second._id).select("+password")).matchPassword(password));
    const pupil = { firstName: "Campus", lastName: "Tester", username: "pupil", email: "pupil@example.test",
        university: "campus", major: "Science", birthDate: "2000-01-01", gender: "Male", password };
    const student = await api("POST", "admin/users", pupil, 201);
    const buyer = await api("POST", "admin/users", { ...pupil, email: "buyer@example.test", username: "buyer" }, 201);
    assert.equal(student.password, undefined);
    await api("GET", "admin/stats", undefined, 401, "");
    const legacy = signed(student._id, {});
    await api("GET", "auth/me", undefined, 200, legacy);
    await api("GET", "admin/users", undefined, 403, legacy);
    await api("PATCH", "admin/users/" + student._id, { role: "moderator", university: "new" });
    await api("GET", "auth/me", undefined, 401, legacy);
    await api("GET", "admin/reports", undefined, 403, signed(student._id, { sessionVersion: 1 }));
    await api("PATCH", "admin/users/" + student._id + "/password", { password: newPassword }, 404);
    assert.ok(await (await Student.findById(student._id).select("+password")).matchPassword(password));
    const found = await api("GET", "admin/users?role=moderator&university=new&search=camp&limit=1");
    assert.equal(found.total, 1);
    assert.equal(found.items[0]._id, student._id);
    const userPath = "admin/users/" + student._id;
    await api("PATCH", userPath, { role: "admin" }, 400);
    await api("PATCH", userPath, { password: newPassword }, 400);
    await api("PATCH", userPath, { email: pupil.email, firstName: "Campus" });
    await api("GET", "admin/products?limit=101", undefined, 400);
    await api("GET", "admin/reports/bad-id", undefined, 400);
    const photo = await sharp({ create: { width: 2, height: 2, channels: 3, background: "green" } }).png().toBuffer();
    const imageData = "data:image/png;base64," + photo.toString("base64");
    for (const key of ["CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"]) process.env[key] = "test";
    let uploads = 0;
    const cleaned = [];
    t.mock.method(cloudinary.uploader, "upload_stream", (_options, callback) => new Writable({
        write(_chunk, _encoding, done) { done(); },
        final(done) { uploads++; callback(null, { secure_url: "https://example.test/img", public_id: "img" + uploads }); done(); }
    }));
    t.mock.method(cloudinary.uploader, "destroy", async key => { cleaned.push(key); return { result: "ok" }; });
    const listing = { seller: student._id, title: "Calculator", category: "electronics", condition: "used", description: "Scientific", price: 80, imageData };
    await api("POST", "admin/products", { ...listing, seller: root.id }, 400);
    const item = await api("POST", "admin/products", listing, 201);
    const itemPath = "admin/products/" + item._id;
    const edited = await api("PATCH", itemPath, { imageData, price: 90 });
    assert.deepEqual(cleaned, ["img1"]);
    const failedInsert = t.mock.method(Product.collection, "insertOne", async () => {
        throw Object.assign(new Error("Synthetic insert conflict"), { code: 11000 });
    });
    await api("POST", "admin/products", listing, 409);
    failedInsert.mock.restore();
    assert.deepEqual(cleaned, ["img1", "img3"]);
    await api("PATCH", itemPath + "/moderation", { action: "approve", updatedAt: edited.updatedAt });
    const foundProducts = await api("GET", "admin/products?status=available&sort=price-desc&search=calculator");
    assert.equal(foundProducts.items[0].seller._id, student._id);
    assert.equal(foundProducts.items[0].imagePublicId, undefined);
    const other = await api("POST", "admin/products", listing, 201);
    const disposable = await api("POST", "admin/products", listing, 201);
    await api("PATCH", "admin/products/" + disposable._id + "/moderation", { action: "reject", updatedAt: disposable.updatedAt });
    await api("DELETE", "admin/products/" + disposable._id, undefined, 204);
    assert.equal((await Product.findById(disposable._id)).status, "removed");
    const ids = [item._id, other._id];
    await Product.updateMany({ _id: { $in: ids } }, { $set: { status: "reserved" } });
    const exchange = await PurchaseRequest.create({ buyer: buyer._id, seller: student._id,
        product: item._id, items: ids.map(product => ({ product, title: "Calculator", price: 90 })), price: 180, title: "Bundle", status: "accepted" });
    await Product.updateOne({ _id: other._id }, { status: "available" });
    await api("PATCH", "admin/requests/" + exchange.id, { action: "cancel" }, 409);
    assert.equal((await Product.findById(item._id)).status, "reserved");
    assert.equal((await PurchaseRequest.findById(exchange.id)).status, "accepted");
    await Product.updateOne({ _id: other._id }, { status: "reserved" });
    await api("PATCH", "admin/requests/" + exchange.id, { action: "cancel" });
    assert.equal(await Product.countDocuments({ _id: { $in: ids }, status: "available" }), 2);
    await api("PATCH", "admin/requests/" + exchange.id, { action: "cancel" }, 409);
    const report = await Report.create({ reporter: buyer._id, product: item._id, reason: "Duplicate" });
    const dismissed = await Report.create({ reporter: buyer._id, product: other._id, reason: "Unclear photo" });
    await api("PATCH", "admin/reports/" + dismissed.id, { action: "dismiss" });
    await api("PATCH", "admin/reports/" + dismissed.id, { action: "remove" }, 409);
    await api("PATCH", "admin/reports/" + report.id, { action: "remove" });
    assert.equal((await Product.findById(item._id)).status, "removed");
    assert.equal((await Report.findById(report.id)).status, "resolved");
    await Student.updateOne({ _id: buyer._id }, { $set: { cart: [other._id], favorites: [other._id] } });
    const related = await api("GET", "admin/users/" + buyer._id);
    assert.equal(related.cart[0]._id, other._id);
    assert.equal(related.favorites[0]._id, other._id);
    assert.equal((await api("GET", "admin/requests?user=" + buyer._id)).total, 1);
    const completed = await PurchaseRequest.create({ buyer: buyer._id, seller: student._id, product: other._id,
        title: "Calculator", price: 90, status: "completed" });
    const review = await Review.create({ exchange: completed.id, reviewer: buyer._id, seller: student._id, product: other._id, rating: 5 });
    for (const [resource, key] of Object.entries({ admins: root.id, users: buyer._id, products: other._id,
        requests: completed.id, reviews: review.id, reports: report.id })) {
        const page = await api("GET", "admin/" + resource + "?limit=1&page=1&sort=oldest");
        assert.equal(page.items.length, 1);
        const record = await api("GET", "admin/" + resource + "/" + key);
        assert.equal(record._id, key);
        for (const field of ["password", "sessionVersion", "imagePublicId", "photoPublicId"]) assert.equal(record[field], undefined);
    }
    assert.equal((await sellerRatingSummaries([student._id])).get(student._id).averageRating, 5);
    await api("DELETE", "admin/reviews/" + review.id, undefined, 204);
    assert.equal((await sellerRatingSummaries([student._id])).size, 0);
    await api("DELETE", "admin/users/" + student._id, undefined, 204);
    await api("GET", "auth/me", undefined, 401, signed(student._id, { sessionVersion: 1 }));
    await api("POST", "auth/login", { email: pupil.email, password }, 401, "");
    await api("PATCH", userPath, { suspended: false, role: "student" });
    await api("GET", "auth/me", undefined, 401, legacy);
    await api("POST", "auth/login", { email: pupil.email, password }, 200, "");
    assert.equal((await api("GET", "admin/requests/" + exchange.id)).seller._id, student._id);
    assert.equal((await api("GET", "admin/stats")).requests.completedPurchases, 1);
    assert.deepEqual((await api("GET", "admin/collections")).map(c => c.name).sort(),
        ["admins", "students", "products", "purchaserequests", "reviews", "reports"].sort());
    await api("PATCH", "admin/admins/" + second._id, { suspended: true });
    await api("GET", "admin/stats", undefined, 401, signed(second._id, { accountType: "admin", sessionVersion: 0 }));
    await api("PATCH", "admin/admins/" + second._id, { suspended: false });
    const secondCookie = signed(second._id, { accountType: "admin", sessionVersion: 2 });
    await api("PATCH", "admin/settings/password", { currentPassword: "incorrect", password }, 403, secondCookie);
    await api("PATCH", "admin/settings/password", { currentPassword: password, password: newPassword }, 200, secondCookie);
    await api("GET", "admin/session", undefined, 401, secondCookie);
    assert.ok(await (await Admin.findById(second._id).select("+password")).matchPassword(newPassword));
    const renewed = signed(second._id, { accountType: "admin", sessionVersion: 3 });
    const results = await Promise.all([ [root.id, renewed], [second._id, adminCookie] ].map(([target, cookie]) =>
        fetch("http://127.0.0.1:" + server.address().port + "/api/admin/admins/" + target, { method: "DELETE", headers: { cookie } })));
    assert.deepEqual(results.map(res => res.status).sort(), [204, 401].sort());
    assert.equal(await Admin.countDocuments({ suspended: false }), 1);
});
