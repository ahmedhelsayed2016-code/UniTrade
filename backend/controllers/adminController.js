import * as reads from "../services/adminReadService.js";
import { createAccount, changeAccount } from "../services/adminAccountService.js";
import * as market from "../services/adminMarketplaceService.js";
import { adminProfile, adminSessionAge, signAdminSession } from "../services/adminService.js";
import { cookieOptions } from "./authController.js";

export const stats = async (_req, res) => res.json(await reads.stats());
export const collections = async (_req, res) => res.json(await reads.collections());
export const updateSettings = operation => async (req, res) => {
    const account = await changeAccount("admins", req.admin._id, req.body, req.admin, operation, true);
    res.cookie("token", signAdminSession(account), { ...cookieOptions, maxAge: adminSessionAge });
    res.json({ admin: adminProfile(account) });
};
export const list = resource => async (req, res) => res.json(await reads.list(resource, req.query));
export const detail = resource => async (req, res) => res.json(await reads.detail(resource, req.params.id));

export const create = resource => async (req, res) => {
    const id = await createAccount(resource, req.body, req.admin);
    res.status(201).json(await reads.detail(resource, id));
};

export const update = (resource, operation) => async (req, res) => {
    await changeAccount(resource, req.params.id, req.body ?? {}, req.admin, operation);
    if (operation === "delete") return res.sendStatus(204);
    res.json(await reads.detail(resource, req.params.id));
};

export const createProduct = async (req, res) => res.status(201).json(await market.createListing(req.body));
export const editProduct = async (req, res) => res.json(await market.editListing(req.params.id, req.body));
export const moderateProduct = async (req, res) => res.json(await market.moderateListing(req.params.id, req.body));
export const removeProduct = async (req, res) => {
    await market.moderateListing(req.params.id, { action: "remove" });
    res.sendStatus(204);
};
export const cancelRequest = async (req, res) => res.json(await market.cancelRequest(req.params.id, req.body));
export const resolveReport = async (req, res) => res.json(await market.resolveReport(req.params.id, req.body));
export const removeReview = async (req, res) => {
    await market.removeReview(req.params.id);
    res.sendStatus(204);
};
