import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import express from "express";
import cookies from "cookie-parser";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import Admin from "../models/Admin.js";
import Student from "../models/Student.js";
import Product from "../models/Product.js";
import Report from "../models/Report.js";
import auth from "../routes/authRoutes.js";
import adminRoutes from "../routes/adminRoutes.js";
import community from "../routes/communityRoutes.js";
import commerce from "../routes/commerceRoutes.js";
import products from "../routes/productRoutes.js";
import reviews from "../routes/reviewRoutes.js";
import { errorHandler } from "../middleware/errorHandler.js";
import { protectDemo } from "../middleware/demoSession.js";

test("typed sessions isolate administrator and student documents sharing an ID", async t => {
    const secret = randomBytes(32).toString("hex");
    const oldSecret = process.env.JWT_SECRET;
    process.env.JWT_SECRET = secret;
    t.after(() => {
        if (oldSecret === undefined) delete process.env.JWT_SECRET;
        else process.env.JWT_SECRET = oldSecret;
    });
    const password = randomBytes(20).toString("hex");
    const admin = new Admin({ firstName: "Test", lastName: "Admin", username: "test-admin",
        email: "admin@example.test", password });
    t.mock.method(Admin.collection, "insertOne", async () => ({ insertedId: admin._id }));
    await admin.save();
    assert.equal(await admin.matchPassword(password), true);
    assert.notEqual(admin.password, password);
    assert.equal(admin.toJSON().password, undefined);
    assert.equal(Admin.collection.name, "admins");
    assert.equal(Student.collection.name, "students");
    const student = new Student({ _id: admin._id, email: "user@example.test",
        password: await bcrypt.hash(password, 4) });
    const selectable = value => ({ select: async () => value });
    t.mock.method(Admin, "findOne", ({ email }) => selectable(email === admin.email ? admin : null));
    t.mock.method(Student, "findOne", ({ email }) => selectable(email === student.email ? student : null));
    t.mock.method(Admin, "findById", async () => admin);
    t.mock.method(Student, "findById", () => selectable(student));
    const empty = () => ({ populate() { return this; }, sort: async () => [] });
    t.mock.method(Product, "find", empty);
    t.mock.method(Report, "find", empty);
    const app = express();
    app.use(cookies());
    app.use("/api", protectDemo);
    for (const [path, router] of Object.entries({ auth, admin: adminRoutes, community, commerce, products, reviews })) {
        app.use("/api/" + path, router);
    }
    app.use(errorHandler);
    const server = await new Promise(resolve => {
        const listener = app.listen(0, "127.0.0.1", () => resolve(listener));
    });
    t.after(() => new Promise(resolve => server.close(resolve)));
    const origin = "http://127.0.0.1:" + server.address().port + "/api/";
    function request(path, cookie = "", method = "GET", body) {
        return fetch(origin + path, { method, headers: { cookie, "content-type": "application/json" },
            body: body && JSON.stringify(body), redirect: "manual" });
    }
    const login = (email, enteredPassword = password) => request("auth/login", "", "POST", { email, password: enteredPassword });
    const cookieOf = response => response.headers.get("set-cookie").split(";")[0];
    assert.equal((await request("admin/session")).status, 401);
    assert.equal((await login(admin.email, "incorrect")).status, 401);
    assert.equal((await request("auth/admin/login", "", "POST", { email: admin.email, password })).status, 404);
    const response = await login(admin.email);
    assert.equal(response.status, 200);
    assert.equal((await response.json()).admin.role, "admin");
    assert.match(response.headers.get("set-cookie"), /HttpOnly/);
    const cookie = cookieOf(response);
    const restored = await (await request("auth/me", cookie)).json();
    const verified = await request("admin/session", cookie);
    assert.equal(verified.status, 200);
    assert.equal(verified.headers.get("cache-control"), "no-store");
    assert.deepEqual(await verified.json(), restored);
    assert.equal(restored.admin.email, admin.email);
    assert.equal(restored.admin.password, undefined);
    for (const [method, path] of [["GET","commerce/cart"], ["GET","commerce/favorites"],
        ["GET","community/requests"], ["POST","community/reports"], ["GET","products/mine"],
        ["GET","reviews/mine"], ["PATCH","auth/me"]]) {
        assert.equal((await request(path, cookie, method)).status, 403, path);
    }
    assert.equal((await request("community/moderation", cookie)).status, 200);
    for (const role of ["student", "moderator"]) {
        const entering = await request("auth/demo/enter", cookie, "POST", { role });
        assert.equal(entering.status, 200);
        const cookies = entering.headers.getSetCookie();
        const demoCookie = cookies.find(value => value.startsWith("token=")).split(";")[0];
        const returnCookie = cookies.find(value => value.startsWith("adminReturn="));
        assert.match(returnCookie, /Path=\/api\/auth\/demo\/exit/);
        assert.match(returnCookie, /HttpOnly/);
        const both = demoCookie + "; " + returnCookie.split(";")[0];
        assert.equal((await (await request("auth/me", demoCookie)).json()).student.role, role);
        assert.equal((await request("admin/session", both)).status, 403);
        assert.equal((await request("auth/login", demoCookie, "POST", { email: admin.email, password })).status, 403);
        assert.equal((await request("products", demoCookie, "POST", {})).status, 403);
        assert.equal((await request("community/moderation/products/" + admin.id, demoCookie, "PATCH", { action: "remove" })).status, 403);
        assert.equal((await request("community/moderation", demoCookie)).status, role === "moderator" ? 200 : 403);
        assert.equal((await request("commerce/cart", demoCookie)).status, role === "student" ? 200 : 403);
        assert.equal((await request("auth/demo/exit", demoCookie, "POST")).status, 401);
        admin.suspended = true;
        assert.equal((await request("auth/demo/exit", both, "POST")).status, 401);
        admin.suspended = false;
        admin.sessionVersion++;
        assert.equal((await request("auth/demo/exit", both, "POST")).status, 401);
        admin.sessionVersion--;
        const exited = await request("auth/demo/exit", both, "POST");
        assert.equal(exited.status, 200);
        assert.ok(exited.headers.getSetCookie().some(value => value.startsWith(cookie + ";")));
        const loggedOut = await request("auth/logout", demoCookie, "POST");
        assert.ok(loggedOut.headers.getSetCookie().some(value => value.startsWith("adminReturn=;")));
    }
    const signed = claims => "token=" + jwt.sign({ id: student._id, ...claims }, secret);
    for (const role of ["student", "moderator"]) {
        student.role = role;
        const normal = await login(student.email);
        assert.equal(normal.status, 200);
        for (const identity of [cookieOf(normal), signed({})]) {
            assert.equal((await request("admin/session", identity)).status, 403);
            assert.equal((await (await request("auth/me", identity)).json()).student.role, role);
            assert.equal((await request("community/moderation", identity)).status, role === "moderator" ? 200 : 403);
        }
    }
    assert.equal((await request("admin/session", signed({ accountType: "unknown" }))).status, 401);
    admin.suspended = true;
    assert.equal((await request("admin/session", cookie)).status, 401);
    assert.equal((await login(admin.email)).status, 403);
    admin.suspended = false;
    admin.sessionVersion++;
    assert.equal((await request("auth/me", cookie)).status, 401);
    const logout = await request("auth/logout", cookie, "POST");
    assert.match(logout.headers.get("set-cookie"), /^token=;/);
});
