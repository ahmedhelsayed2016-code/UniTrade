import * as service from "../services/reviewService.js";
import { requestData } from "./requestData.js";

export async function getProductReviews(req, res) {
    const result = await service.getProductReviews(
        requestData(req)
    );

    res.status(200).json(result);
}

export async function getSellerReviews(req, res) {
    const result = await service.getSellerReviews(
        requestData(req)
    );

    res.status(200).json(result);
}

export async function getMyReviews(req, res) {
    const reviews = await service.getMyReviews(
        requestData(req)
    );

    res.status(200).json(reviews);
}

export async function createReview(req, res) {
    const review = await service.createReview(
        requestData(req)
    );

    res.status(201).json(review);
}