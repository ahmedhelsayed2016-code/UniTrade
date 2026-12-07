import express from "express";

import {
    listProducts,
    listMine,
    getMine,
    getImage,
    getProduct,
    createProduct,
    updateProduct,
    deleteProduct
} from "../controllers/productController.js";

import {
    requireStudent
} from "../middleware/requireStudent.js";

import {
    noStore
} from "../middleware/noStore.js";

import {
    validateProductId
} from "../validators/productInput.js";

const router = express.Router();

const readProductBody = express.json({
    limit: "8mb"
});

router.get(
    "/",
    listProducts
);

router.get(
    "/mine",
    noStore,
    requireStudent,
    listMine
);

router.get(
    "/mine/:id",
    noStore,
    requireStudent,
    validateProductId,
    getMine
);

router.get(
    "/:id/image",
    noStore,
    validateProductId,
    getImage
);

router.get(
    "/:id",
    validateProductId,
    getProduct
);

router.post(
    "/",
    noStore,
    requireStudent,
    readProductBody,
    createProduct
);

router.patch(
    "/:id",
    noStore,
    requireStudent,
    validateProductId,
    readProductBody,
    updateProduct
);

router.delete(
    "/:id",
    noStore,
    requireStudent,
    validateProductId,
    deleteProduct
);

export default router;