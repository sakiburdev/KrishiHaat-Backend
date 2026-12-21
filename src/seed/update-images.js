// Non-destructive image refresh for an existing KrishiHaat database.
// Unlike seed.js it never drops data: it only updates the `image` field on the
// ten seeded crops and cascades the same URL to their batches and orders.
// Usage (from krishihaat-server): npm run update-images
import mongoose from "mongoose";
import { connectDB, mongoClient } from "../config/db.js";
import { CROP_PHOTOS } from "./crop-images.js";
import { Crop } from "../modules/crop/crop.model.js";
import { Batch } from "../modules/batch/batch.model.js";
import { Order } from "../modules/order/order.model.js";

const run = async () => {
  await connectDB();

  let crops = 0;
  let batches = 0;
  let orders = 0;

  for (const [cropName, image] of Object.entries(CROP_PHOTOS)) {
    const crop = await Crop.findOne({ name: cropName }).lean();
    if (!crop) {
      console.log(`  skip (crop not found): ${cropName}`);
      continue;
    }

    const cropResult = await Crop.updateOne({ _id: crop._id }, { $set: { image } });
    crops += cropResult.modifiedCount;

    const batchResult = await Batch.updateMany(
      { $or: [{ cropId: crop._id }, { cropName }] },
      { $set: { image } },
    );
    batches += batchResult.modifiedCount;

    const orderResult = await Order.updateMany({ cropName }, { $set: { image } });
    orders += orderResult.modifiedCount;

    console.log(
      `  ${cropName}: crop ${cropResult.matchedCount}/${cropResult.modifiedCount}, ` +
        `batches ${batchResult.matchedCount}/${batchResult.modifiedCount}, ` +
        `orders ${orderResult.matchedCount}/${orderResult.modifiedCount} (matched/updated)`,
    );
  }

  console.log("");
  console.log(`Done. Updated ${crops} crops, ${batches} batches, ${orders} orders.`);
};

try {
  await run();
} catch (error) {
  console.error("Image update failed:", error);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
  await mongoClient.close();
}
