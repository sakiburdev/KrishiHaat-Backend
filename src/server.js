import app from "./app.js";
import { env } from "./config/env.js";
import { connectDB } from "./config/db.js";

if (!process.env.VERCEL) {
  await connectDB();
  console.log("Successfully connected to MongoDB");

  app.listen(env.port, () => {
    console.log(`Server is running on port:${env.port}`);
  });
}

export default app;
