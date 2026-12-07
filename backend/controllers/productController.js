import * as service from "../services/productService.js";
import { requestData } from "./requestData.js";
export async function listProducts(req, res) {
    const result = await service.listProducts(
        requestData(req)
    );

    res.setHeader("X-Total-Count", result.total);

    res.status(200).json(result.products);
}
export async function listMine(req, res) {
    const products = await service.listMine(
        requestData(req)
    );

    res.status(200).json(products);
}

export async function getMine(req, res) {
    const product = await service.getMine(
        requestData(req)
    );

    res.status(200).json(product);
}

export async function getImage(req, res) {
    const result = await service.getImage(
        requestData(req)
    );

    return res.redirect(302, result.redirect);
}

export async function getProduct(req, res) {
    const product = await service.getProduct(
        requestData(req)
    );

    res.status(200).json(product);
}

export async function createProduct(req, res) {
    const product = await service.createProduct(
        requestData(req)
    );

    res.status(201).json(product);
}

export async function updateProduct(req, res) {
    const product = await service.updateProduct(
        requestData(req)
    );

    res.status(200).json(product);
}

export async function deleteProduct(req, res) {
    await service.deleteProduct(
        requestData(req)
    );

    res.sendStatus(204);
}