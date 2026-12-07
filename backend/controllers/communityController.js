import * as service from "../services/communityService.js";
import { requestData } from "./requestData.js";

export async function createRequest(req, res) {
    const request = await service.createRequest(
        requestData(req)
    );

    res.status(201).json(request);
}

export async function listRequests(req, res) {
    const requests = await service.listRequests(
        requestData(req)
    );

    res.status(200).json(requests);
}

export async function sendMessage(req, res) {
    const request = await service.sendMessage(
        requestData(req)
    );

    res.status(200).json(request);
}

export async function updateRequest(req, res) {
    const request = await service.updateRequest(
        requestData(req)
    );

    res.status(200).json(request);
}

export async function createReport(req, res) {
    const report = await service.createReport(
        requestData(req)
    );

    res.status(201).json(report);
}

export async function getModeration(req, res) {
    const result = await service.getModeration();

    res.status(200).json(result);
}

export async function moderateProduct(req, res) {
    const product = await service.moderateProduct(
        requestData(req)
    );

    res.status(200).json(product);
}

export async function moderateReport(req, res) {
    const report = await service.moderateReport(
        requestData(req)
    );

    res.status(200).json(report);
}