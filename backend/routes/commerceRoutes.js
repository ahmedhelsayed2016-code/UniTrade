import express from "express";

import {
    getCart,
    addCart,
    removeCart,
    getFavorites,
    addFavorite,
    removeFavorite
} from "../controllers/commerceController.js";

import {
    requireStudent
} from "../middleware/requireStudent.js";

import {
    noStore
} from "../middleware/noStore.js";

const router = express.Router();

router.use(noStore);

router.use(requireStudent);

router.get(
    "/cart",
    getCart
);

router.post(
    "/cart/:productId",
    addCart
);

router.delete(
    "/cart/:productId",
    removeCart
);

router.get(
    "/favorites",
    getFavorites
);

router.post(
    "/favorites/:productId",
    addFavorite
);

router.delete(
    "/favorites/:productId",
    removeFavorite
);

export default router;