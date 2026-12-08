import express from "express";
import { requireAccount } from "../middleware/requireAccount.js";
import { requireAdmin } from "../middleware/requireAdmin.js";
import { noStore } from "../middleware/noStore.js";
import { adminProfile } from "../services/adminService.js";
import * as controller from "../controllers/adminController.js";
import { id } from "../validators/adminValidation.js";
import { authRateLimit } from "../middleware/authRateLimit.js";

const router = express.Router();
router.use(noStore, requireAccount, requireAdmin);
router.get("/session", (req, res) => res.json({ admin: adminProfile(req.admin) }));
router.get("/stats", controller.stats);
router.get("/collections", controller.collections);

const json = express.json({ limit: "16kb" });
const listingBody = express.json({ limit: "8mb" });
router.patch("/settings", json, controller.updateSettings("edit"));
router.patch("/settings/password", json, authRateLimit(20), controller.updateSettings("password"));
router.param("id", (_req, _res, next, value) => { id(value); next(); });

for (const resource of ["admins", "users", "products", "requests", "reviews", "reports"]) {
    router.get("/" + resource, controller.list(resource));
    router.get("/" + resource + "/:id", controller.detail(resource));
}
for (const resource of ["admins", "users"]) {
    const path = "/" + resource;
    router.post(path, json, controller.create(resource));
    router.patch(path + "/:id", json, controller.update(resource, "edit"));
    router.patch(path + "/:id/password", json, controller.update(resource, "password"));
    router.delete(path + "/:id", controller.update(resource, "delete"));
}
router.post("/products", listingBody, controller.createProduct);
router.patch("/products/:id", listingBody, controller.editProduct);
router.patch("/products/:id/moderation", json, controller.moderateProduct);
router.delete("/products/:id", controller.removeProduct);
router.patch("/requests/:id", json, controller.cancelRequest);
router.delete("/reviews/:id", controller.removeReview);
router.patch("/reports/:id", json, controller.resolveReport);
export default router;
