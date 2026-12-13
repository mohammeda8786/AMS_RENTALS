import mongoose from "mongoose";
import {env} from "./env.js";

export const connectDB = async () =>{
    const connection = await mongoose.connect(env.mongoUri,{serverSelectionTimeoutMS:5000});

    console.log("MongoDB connected successfully");
    console.log(`Database: ${connection.connection.name}`);

    
};