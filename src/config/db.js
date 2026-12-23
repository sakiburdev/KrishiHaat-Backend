import mongoose from "mongoose";
import { MongoClient } from "mongodb";
import { env } from "./env.js";

export const DB_NAME = "KrishiHaat";

let connectionPromise = null;

export const connectDB = () => {
  if (!connectionPromise) {
    connectionPromise = mongoose
      .connect(env.mongodbUri, {
        dbName: DB_NAME,
        serverSelectionTimeoutMS: 10000,
      })
      .catch((error) => {
        connectionPromise = null;
        throw error;
      });
  }
  return connectionPromise;
};

export const mongoClient = new MongoClient(env.mongodbUri);
export const authDb = mongoClient.db(DB_NAME);

export const runTransaction = async (work) => {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
};
