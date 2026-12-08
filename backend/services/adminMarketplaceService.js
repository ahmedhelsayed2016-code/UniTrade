import mongoose from "mongoose";
import Student from "../models/Student.js";
import Product from "../models/Product.js";
import PurchaseRequest, { requestProductIds } from "../models/PurchaseRequest.js";
import Review from "../models/Review.js";
import Report from "../models/Report.js";
import { fields, id, oneOf } from "../validators/adminValidation.js";
import { createProduct, updateProduct } from "./productService.js";
import { moderateProduct, moderateReport } from "./communityService.js";
import { HttpError } from "./httpError.js";

const listingFields = ["title", "description", "category", "condition", "price", "imageData"];

export async function createListing(body) {
    fields(body, [...listingFields, "seller"]);
    const seller = await Student.exists({ _id: id(body.seller), suspended: { $ne: true },
        role: { $in: ["student", "moderator"] } });
    if (!seller) throw new HttpError(400, "Choose an active student or moderator as seller.");
    return createProduct({ body, studentId: seller._id });
}

export async function editListing(key, body) {
    fields(body, listingFields);
    const listing = await Product.findById(key);
    if (!listing) throw new HttpError(404, "Product not found.");
    return updateProduct({ params: { id: key }, studentId: listing.seller,
        expectedUpdatedAt: listing.updatedAt, body: { ...listing.toObject(), ...body } });
}

export async function moderateListing(key, body) {
    fields(body, ["action", "updatedAt"]);
    return moderateProduct({ params: { id: key }, body });
}

export async function cancelRequest(key, body) {
    fields(body, ["action"]);
    oneOf(body.action, ["cancel"], "request action");
    return mongoose.connection.transaction(async session => {
        const request = await PurchaseRequest.findById(key).session(session);
        if (!request) throw new HttpError(404, "Request not found.");
        if (!["inquiry", "pending", "accepted"].includes(request.status)) {
            throw new HttpError(409, "Only an open request can be cancelled.");
        }
        if (request.status === "accepted") {
            const ids = requestProductIds(request);
            const result = await Product.updateMany({ _id: { $in: ids }, seller: request.seller, status: "reserved" },
                { $set: { status: "available" } }, { session });
            if (result.matchedCount !== ids.length) throw new HttpError(409, "Reservation changed. Refresh the request.");
        }
        request.status = "cancelled";
        await request.save({ session });
        return request;
    });
}

export async function removeReview(key) {
    const result = await Review.deleteOne({ _id: key });
    if (!result.deletedCount) throw new HttpError(404, "Review not found.");
}

export async function resolveReport(key, body) {
    fields(body, ["action"]);
    oneOf(body.action, ["dismiss", "remove"], "report action");
    if (body.action === "dismiss") return moderateReport({ params: { id: key } });
    const report = await Report.findById(key).select("product status");
    if (!report) throw new HttpError(404, "Report not found.");
    if (report.status !== "open") throw new HttpError(409, "Report already resolved.");
    await moderateProduct({ params: { id: String(report.product) }, body: { action: "remove" }, sourceReportId: key });
    return Report.findById(key);
}
