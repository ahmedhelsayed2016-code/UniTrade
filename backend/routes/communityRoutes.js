import express from "express";

import {
    createRequest,
    listRequests,
    sendMessage,
    updateRequest,
    createReport,
    getModeration,
    moderateProduct,
    moderateReport
} from "../controllers/communityController.js";

import {
    requireStudent
} from "../middleware/requireStudent.js";

import {
    requireModerator
} from "../middleware/requireModerator.js";

import {
    noStore
} from "../middleware/noStore.js";

import { requireAccount } from "../middleware/requireAccount.js";

const router = express.Router();

router.use(noStore);

router.use("/moderation", requireAccount, requireModerator);
router.use(["/requests", "/reports"], requireStudent);

router.post(
    "/requests",
    createRequest
);

router.get(
    "/requests",
    listRequests
);

router.post(
    "/requests/:id/messages",
    sendMessage
);

router.patch(
    "/requests/:id",
    updateRequest
);

router.post(
    "/reports",
    createReport
);

router.get(
    "/moderation",
    getModeration
);

router.patch(
    "/moderation/products/:id",
    moderateProduct
);

router.patch(
    "/moderation/reports/:id",
    moderateReport
);

export default router;