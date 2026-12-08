import jwt from "jsonwebtoken";

export const adminSessionAge = 24 * 60 * 60 * 1000;

export function adminProfile(admin) {
    return {
        id: admin._id,
        firstName: admin.firstName,
        lastName: admin.lastName,
        username: admin.username,
        email: admin.email,
        role: "admin",
        accountType: "admin"
    };
}

export function signAdminSession(admin) {
    return jwt.sign(
        {
            id: admin._id,
            accountType: "admin",
            sessionVersion: admin.sessionVersion
        },
        process.env.JWT_SECRET,
        {
            algorithm: "HS256",
            expiresIn: adminSessionAge / 1000
        }
    );

}
