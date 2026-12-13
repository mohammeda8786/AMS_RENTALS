import app from  "./app.js";
import { connectDB } from "./config/database.js";
import {env} from "./config/env.js";
import { initializeDemoOwner } from "./config/demo-owner.js";
const startServer = async () => {
    try{
        await connectDB();
        if (env.demoMode) {
            await initializeDemoOwner();
            console.log("Demo owner context is ready.");
        }

        const server = app.listen(env.port, env.demoMode ? "127.0.0.1" : undefined, () => {
            console.log(`Vandi server is running peacefully on ${env.port}`);
            console.log(`healt check: http://localhost:${env.port}/api/v1/health`);


        });
        server.on("error", (error) => {
            console.error("HTTP server failed:", error.message);
            process.exit(1);

        });
    }
    catch(error){
        console.error("HTTP server failed:", error.message);
        process.exit(1);

    }
};

if (process.env.VERCEL !== "1") void startServer();

export default app;