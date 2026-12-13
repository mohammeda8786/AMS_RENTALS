import mongoose from "mongoose";
import {env} from "./env.js";

let connectionPromise;

export const connectDB = async () =>{
    if (mongoose.connection.readyState === 1) return mongoose.connection;
    if (!connectionPromise) {
        connectionPromise = mongoose.connect(env.mongoUri,{serverSelectionTimeoutMS:5000})
            .then((connection) => {
                connectionPromise = undefined;
                console.log("MongoDB connected successfully");
                console.log(`Database: ${connection.connection.name}`);
                return connection;
            })
            .catch((error) => {
                connectionPromise = undefined;
                throw error;
            });
    }

    return connectionPromise;
};