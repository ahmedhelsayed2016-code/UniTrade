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

const router = express.Router();

router.use(noStore);

router.use(requireStudent);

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
    requireModerator,
    getModeration
);

router.patch(
    "/moderation/products/:id",
    requireModerator,
    moderateProduct
);

router.patch(
    "/moderation/reports/:id",
    requireModerator,
    moderateReport
);

export default router;