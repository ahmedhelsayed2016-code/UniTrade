import mongoose from "mongoose";

const connectDB = async () => {
    try {
        const mongoURI =
            process.env.MONGO_URI ||
            process.env.MONGODB_URI;

        if (!mongoURI) {
            throw new Error(
                "MONGO_URI is missing in environment variables"
            );
        }

        await mongoose.connect(mongoURI);

        console.log("MongoDB connected successfully");
        console.log("Database:", mongoose.connection.name);
        console.log("Host:", mongoose.connection.host);

    } catch (error) {
        console.error(
            "MongoDB connection failed:",
            error.message
        );

        process.exit(1);
    }
};

export default connectDB;