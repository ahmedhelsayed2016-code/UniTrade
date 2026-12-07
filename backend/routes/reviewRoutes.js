import express from "express";

import {
    getProductReviews,
    getSellerReviews,
    getMyReviews,
    createReview
} from "../controllers/reviewController.js";

import {
    requireStudent
} from "../middleware/requireStudent.js";

import {
    noStore
} from "../middleware/noStore.js";

const router = express.Router();

router.get(
    "/product/:productId",
    getProductReviews
);

router.get(
    "/seller/:sellerId",
    getSellerReviews
);

router.use(noStore);

router.use(requireStudent);

router.get(
    "/mine",
    getMyReviews
);

router.post(
    "/",
    createReview
);

export default router;