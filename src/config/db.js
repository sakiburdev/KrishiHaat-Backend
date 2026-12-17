import mongoose from "mongoose";
import { MongoClient } from "mongodb";
import { env } from "./env.js";

let connectionPromise = null;

export const connectDB = () => {
  if (!connectionPromise) {
    connectionPromise = mongoose
      .connect(env.mongodbUri, { serverSelectionTimeoutMS: 10000 })
      .catch((error) => {
        connectionPromise = null;
        throw error;
      });
  }
  return connectionPromise;
};

export const mongoClient = new MongoClient(env.mongodbUri);
export const authDb = mongoClient.db();
