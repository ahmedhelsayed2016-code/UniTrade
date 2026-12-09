import assert from "node:assert/strict";
import { createServer } from "node:http";
import test from "node:test";
import express from "express";
import Product from "../models/Product.js";
import { listOptions } from "../validators/adminValidation.js";
import { normalizeRequest } from "../vercel-request.js";

test("Vercel dispatch gives Express only the client query parameters", async () => {
    const app = express();
    app.get("/api/admin/products", (req, res) => {
        const { page, limit } = listOptions(req.query, { model: Product, search: [], filters: [] });
        res.json({ page, limit, keys: Object.keys(req.query) });
    });
    app.use((error, _req, res, _next) => {
        res.status(error.status || 400).json({ message: error.message });
    });
    const server = createServer((req, res) => {
        const query = Object.fromEntries(new URL(req.url, "http://localhost").searchParams);
        Object.defineProperty(req, "query", { configurable: true, get: () => query });
        normalizeRequest(req);
        app(req, res);
    });
    await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
    try {
        const url = "http://127.0.0.1:" + server.address().port;
        const ok = await fetch(url + "/api/dispatch?__unitrade_path=admin/products&page=2&limit=3");
        assert.equal(ok.status, 200);
        assert.deepEqual(await ok.json(), { page: 2, limit: 3, keys: ["page", "limit"] });
        const noParams = await fetch(url + "/api/admin/products?__unitrade_path=admin/products");
        assert.deepEqual(await noParams.json(), { page: 1, limit: 20, keys: [] });
        const invalid = await fetch(url + "/api/dispatch?__unitrade_path=admin/products&unsupported=1");
        assert.equal(invalid.status, 400);
        assert.equal((await invalid.json()).message, "Missing or unsupported fields.");
        const duplicate = await fetch(url + "/api/dispatch?__unitrade_path=admin/products&page=1&page=2");
        assert.equal(duplicate.status, 400);
    } finally {
        await new Promise(resolve => server.close(resolve));
    }
});
