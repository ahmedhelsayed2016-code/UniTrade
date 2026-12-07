import * as service from "../services/commerceService.js";
import { requestData } from "./requestData.js";

export async function getCart(req, res) {
    const result = await service.getCart(
        requestData(req)
    );

    res.status(200).json(result);
}

export async function addCart(req, res) {
    const result = await service.addCart(
        requestData(req)
    );

    res.status(200).json(result);
}

export async function removeCart(req, res) {
    const result = await service.removeCart(
        requestData(req)
    );

    res.status(200).json(result);
}

export async function getFavorites(req, res) {
    const result = await service.getFavorites(
        requestData(req)
    );

    res.status(200).json(result);
}

export async function addFavorite(req, res) {
    const result = await service.addFavorite(
        requestData(req)
    );

    res.status(200).json(result);
}

export async function removeFavorite(req, res) {
    const result = await service.removeFavorite(
        requestData(req)
    );

    res.status(200).json(result);
}