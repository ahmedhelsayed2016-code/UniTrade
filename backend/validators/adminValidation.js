import mongoose from "mongoose";
import { HttpError } from "../services/httpError.js";

export function id(value) {
    if (typeof value !== "string" || !mongoose.isObjectIdOrHexString(value)) {
        throw new HttpError(400, "Invalid document ID.");
    }
    return value;
}

export function fields(value, allowed, allowEmpty = false) {
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new HttpError(400, "Expected an object.");
    const keys = Object.keys(value);
    if ((!allowEmpty && !keys.length) || keys.some(key => !allowed.includes(key))) {
        throw new HttpError(400, "Missing or unsupported fields.");
    }
    return value;
}

export function oneOf(value, allowed, label) {
    if (!allowed.includes(value)) throw new HttpError(400, "Invalid " + label + ".");
    return value;
}

function integer(value, fallback, max) {
    if (value === undefined) return fallback;
    if (typeof value !== "string" || !/^[1-9]\d*$/.test(value) || Number(value) > max) {
        throw new HttpError(400, "Number outside the supported range.");
    }
    return Number(value);
}

export function listOptions(query, config) {
    const { model, search, filters } = config;
    fields(query, ["page", "limit", "sort", "search", ...filters], true);
    for (const value of Object.values(query)) {
        if (typeof value !== "string" || !value.trim() || value.length > 120) throw new HttpError(400, "Invalid query value.");
    }
    const filter = {};
    if (query.search) {
        const pattern = new RegExp(query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
        filter.$or = search.map(key => ({ [key]: pattern }));
        if (mongoose.isObjectIdOrHexString(query.search)) filter.$or.push({ _id: query.search });
    }
    for (const key of filters) {
        const value = query[key];
        if (value === undefined) continue;
        if (key === "status" && ["admins", "students"].includes(model.collection.name)) {
            oneOf(value, ["active", "suspended"], "account status");
            filter.suspended = value === "active" ? { $ne: true } : true;
        } else if (key === "user") {
            const paths = config.related;
            filter.$and = [{ $or: paths.map(path => ({ [path]: id(value) })) }];
        } else if (key === "university") filter.university = value.trim().toLowerCase();
        else if (key === "rating") filter.rating = integer(value, 1, 5);
        else if (model.schema.path(key)?.instance === "ObjectId") filter[key] = id(value);
        else filter[key] = oneOf(value, model.schema.path(key).enumValues, key);
    }
    const sorts = { newest: { createdAt: -1, _id: -1 }, oldest: { createdAt: 1, _id: 1 } };
    if (model.schema.path("price")) {
        sorts["price-asc"] = { price: 1, _id: 1 };
        sorts["price-desc"] = { price: -1, _id: -1 };
    }
    const order = oneOf(query.sort ?? "newest", Object.keys(sorts), "sort order");
    return { filter, sort: sorts[order], page: integer(query.page, 1, 10000), limit: integer(query.limit, 20, 100) };
}
