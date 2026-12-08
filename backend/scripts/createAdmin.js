import "dotenv/config";
import { randomBytes } from "node:crypto";
import mongoose from "mongoose";
import Admin from "../models/Admin.js";
import { normalizeEmail } from "../validators/authValidation.js";

async function run() {
    const [address, firstName, lastName, username] = process.argv.slice(2);
    const email = normalizeEmail(address);
    if (!email || ![firstName, lastName, username].every(value => value?.trim())) {
        throw new Error("Usage: node scripts/createAdmin.js EMAIL FIRST_NAME LAST_NAME USERNAME");
    }
    if (!process.stdout.isTTY) throw new Error("Run interactively to receive the generated password.");
    const uri = process.env.MONGO_URI || process.env.MONGODB_URI;
    if (!uri) throw new Error("Set MONGO_URI in the backend environment.");
    await mongoose.connect(uri);
    await Admin.init();
    if (await Admin.exists({})) throw new Error("An administrator already exists.");

    const password = randomBytes(24).toString("base64url");
    // Concurrent first-time invocations compete for the same unique document ID.
    await Admin.create({ _id: new mongoose.Types.ObjectId("000000000000000000000001"),
        firstName, lastName, username, email, password });
    console.log("Account created. Save this password in your password manager:", password);
}

try {
    await run();
} catch (error) {
    const messages = ["Usage:", "Run interactively", "Set MONGO_URI", "An administrator already exists."];
    console.error(messages.some(prefix => error.message.startsWith(prefix)) ? error.message :
        error.code === 11000 ? "Administrator already initialized or identifiers already used." :
        "Creation failed. Verify the database connection, name lengths, and username format.");
    process.exitCode = 1;
} finally {
    await mongoose.disconnect();
}
