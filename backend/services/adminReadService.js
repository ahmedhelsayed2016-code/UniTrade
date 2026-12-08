import Admin from "../models/Admin.js";
import Student from "../models/Student.js";
import Product from "../models/Product.js";
import PurchaseRequest from "../models/PurchaseRequest.js";
import Review from "../models/Review.js";
import Report from "../models/Report.js";
import { listOptions } from "../validators/adminValidation.js";
import { HttpError } from "./httpError.js";

const name = "firstName lastName username";
const identity = name + " email role suspended createdAt updatedAt";
const product = "title price status imageUrl seller";
const people = ["firstName", "lastName", "username", "email"];
const ref = (path, select) => ({ path, select });

export const resources = {
    admins: { model: Admin, select: identity, search: people, filters: ["status"],
        actions: ["create", "edit", "suspend", "reactivate", "resetPassword", "delete"] },
    users: { model: Student, select: identity + " birthDate university otherUniversity major gender photoUrl",
        search: people, filters: ["role", "university", "status"], actions: ["create", "edit", "suspend", "reactivate", "resetPassword", "archive"] },
    products: { model: Product, select: "title description price category condition imageUrl seller status createdAt updatedAt",
        search: ["title", "description"], filters: ["category", "condition", "seller", "status"], refs: [ref("seller", name)],
        actions: ["create", "edit", "approve", "reject", "remove"] },
    requests: { model: PurchaseRequest, select: "buyer seller product items title price status completedAt createdAt updatedAt",
        search: ["title", "items.title"], filters: ["status", "buyer", "seller", "user"], related: ["buyer", "seller", "messages.sender"],
        refs: [ref("buyer", name), ref("seller", name), ref("product", product), ref("items.product", product)], actions: ["cancel"] },
    reviews: { model: Review, select: "exchange product additionalProducts reviewer seller rating comment createdAt updatedAt",
        search: ["comment"], filters: ["rating", "reviewer", "seller", "user"], related: ["reviewer", "seller"],
        refs: [ref("reviewer", name), ref("seller", name), ref("product", product), ref("additionalProducts", product)], actions: ["delete"] },
    reports: { model: Report, select: "product reporter reason status resolution createdAt updatedAt", search: ["reason"],
        filters: ["status", "reporter", "product"], refs: [ref("reporter", name),
            { ...ref("product", product), populate: ref("seller", name) }], actions: ["dismiss", "removeProduct"] }
};

export async function list(resource, query) {
    const config = resources[resource];
    const { filter, sort, page, limit } = listOptions(query, config);
    const records = config.model.find(filter).select(config.select).sort(sort).skip((page - 1) * limit).limit(limit);
    for (const relation of config.refs ?? []) records.populate(relation);
    const [items, total] = await Promise.all([records, config.model.countDocuments(filter)]);
    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
}

export async function detail(resource, id) {
    const config = resources[resource];
    const record = config.model.findById(id).select(config.select);
    for (const relation of config.refs ?? []) record.populate(relation);
    if (resource === "requests") record.select("messages").populate(ref("messages.sender", name));
    if (resource === "users") record.select("cart favorites").populate(ref("cart favorites", product));
    const result = await record;
    if (!result) throw new HttpError(404, "Record not found.");
    return result;
}

export function collections() {
    return Promise.all(Object.entries(resources).map(async ([key, config]) => ({
        name: config.model.collection.name, endpoint: "/api/admin/" + key,
        count: await config.model.countDocuments(), displayFields: config.select.split(" "),
        operations: ["list", "view", ...config.actions]
    })));
}

async function statusCounts(model) {
    const counts = Object.fromEntries(model.schema.path("status").enumValues.map(key => [key, 0]));
    const rows = await model.aggregate([{ $group: { _id: "$status", total: { $sum: 1 } } }]);
    for (const row of rows) counts[row._id] = row.total;
    return { total: rows.reduce((sum, row) => sum + row.total, 0), byStatus: counts };
}

async function accountCounts(model) {
    const [row] = await model.aggregate([{ $group: {
        _id: null, total: { $sum: 1 },
        suspended: { $sum: { $cond: [{ $eq: ["$suspended", true] }, 1, 0] } },
        moderators: { $sum: { $cond: [{ $eq: ["$role", "moderator"] }, 1, 0] } }
    } }]);
    const { total = 0, suspended = 0, moderators = 0 } = row ?? {};
    const counts = { total, active: total - suspended, suspended };
    return model === Student ? { ...counts, moderators, students: total - moderators } : counts;
}

export async function stats() {
    const [admins, users, products, requests, reviews, reports, recent] = await Promise.all([
        accountCounts(Admin), accountCounts(Student),
        statusCounts(Product), statusCounts(PurchaseRequest), Review.countDocuments(), statusCounts(Report),
        Promise.all(Object.values(resources).map(async ({ model }) => {
            const rows = await model.find().select("_id updatedAt").sort({ updatedAt: -1 }).limit(5).lean();
            return rows.map(row => ({ collection: model.collection.name, id: row._id, updatedAt: row.updatedAt }));
        }))
    ]);
    return { admins, users, products,
        requests: { ...requests, completedPurchases: requests.byStatus.completed }, reviews, reports,
        recentActivity: recent.flat().sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 5) };
}
