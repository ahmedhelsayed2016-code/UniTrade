const demoId = "d00000000000000000000001";
const seller = { _id: "d00000000000000000000002", firstName: "Sample", lastName: "Seller" };
const product = {
    _id: "d00000000000000000000003", title: "Sample campus headphones",
    description: "A sample listing for the read-only preview.", price: 250, category: "electronics", condition: "used",
    imageUrl: "/market-headphones.webp", status: "available", seller, updatedAt: "2026-01-01T12:00:00.000Z"
};
const pending = {
    ...product, _id: "d00000000000000000000004", title: "Sample pending listing", status: "pending"
};
const buyer = { _id: demoId, firstName: "Demo", lastName: "Student" };
const review = {
    _id: "d00000000000000000000009", rating: 5, reviewer: buyer,
    comment: "Sample feedback after a campus exchange.", createdAt: product.updatedAt
};
const request = {
    _id: "d00000000000000000000005", buyer, seller, title: product.title, price: product.price,
    product, status: "pending", createdAt: product.updatedAt,
    messages: [{ _id: "d00000000000000000000006", sender: demoId, text: "Is this still available?", createdAt: product.updatedAt }]
};

export function demoProfile(role) {
    return {
        id: role === "student" ? demoId : "d00000000000000000000007",
        firstName: "Demo", lastName: role === "student" ? "Student" : "Moderator", username: "demo-" + role,
        email: role + "@demo.invalid", university: "Demo University", major: "Computer Science",
        birthDate: "2004-01-01", gender: "Male", role, accountType: "demo"
    };
}

export function previewRead(path, role) {
    if (path === "/auth/me") return { student: demoProfile(role) };
    if (path === "/community/moderation" && role === "moderator") return {
        pending: [pending], available: [product], reports: [{
            _id: "d00000000000000000000008", status: "open", reason: "Sample report for review",
            product, reporter: buyer
        }]
    };
    if (path === "/products/" + product._id) return product;
    if (path === "/reviews/product/" + product._id || path === "/reviews/seller/" + seller._id) {
        return { averageRating: 5, reviewCount: 1, reviews: [review] };
    }
    if (path === "/reviews/seller/" + demoId) {
        return { averageRating: null, reviewCount: 0, reviews: [] };
    }
    if (role !== "student") return undefined;
    if (path === "/community/requests") return [request];
    if (path === "/commerce/cart" || path === "/commerce/favorites") return { items: [product] };
    if (path === "/reviews/mine" || path === "/products/mine") return [];
    return undefined;
}
