import mongoose from "mongoose";
import { connectDB, mongoClient, DB_NAME } from "../config/db.js";
import { env } from "../config/env.js";
import { auth } from "../lib/auth.js";
import { generateTranId, roundMoney } from "../lib/helpers.js";
import {
  ORDER_STATUS,
  PAYMENT_STATUS,
  TRANSACTION_STATUS,
} from "../lib/constants.js";
import { User } from "../modules/user/user.model.js";
import { Crop } from "../modules/crop/crop.model.js";
import { Batch } from "../modules/batch/batch.model.js";
import { Order } from "../modules/order/order.model.js";
import { Payment } from "../modules/payment/payment.model.js";
import { cropPhoto } from "./crop-images.js";

if (!process.argv.includes("--yes")) {
  console.log(
    "This command ERASES the whole KrishiHaat database and creates demo data.",
  );
  console.log("To continue, run:  npm run seed -- --yes");
  process.exit(0);
}

const DAY = 24 * 60 * 60 * 1000;
const daysFromNow = (days) => new Date(Date.now() + days * DAY);

const picture = (cropName) => cropPhoto(cropName);

// Demo accounts

const ACCOUNTS = [
  {
    name: "KrishiHaat Admin",
    email: "admin@krishihaat.com",
    password: "Admin@123",
    role: "admin",
    phone: "01700000001",
    district: "Dhaka",
    address: "Gulshan 2, Dhaka",
  },
  {
    name: "Abdul Karim",
    email: "operator1@krishihaat.com",
    password: "Operator@123",
    role: "operator",
    verified: true,
    phone: "01700000002",
    district: "Rajshahi",
    address: "Godagari, Rajshahi",
    farmName: "Barind Mango Growers",
  },
  {
    name: "Shahida Begum",
    email: "operator2@krishihaat.com",
    password: "Operator@123",
    role: "operator",
    verified: true,
    phone: "01700000003",
    district: "Khulna",
    address: "Koyra, Khulna",
    farmName: "Sundarban Harvest Collective",
  },
  {
    name: "Rafiqul Islam",
    email: "operator3@krishihaat.com",
    password: "Operator@123",
    role: "operator",
    verified: false,
    phone: "01700000004",
    district: "Sunamganj",
    address: "Tahirpur, Sunamganj",
    farmName: "Haor Fish Farmers",
  },
  {
    name: "Nusrat Jahan",
    email: "user@krishihaat.com",
    password: "User@123",
    role: "user",
    phone: "01700000005",
    district: "Dhaka",
    address: "House 12, Road 5, Dhanmondi, Dhaka",
  },
  {
    name: "Tanvir Ahmed",
    email: "buyer2@krishihaat.com",
    password: "User@123",
    role: "user",
    phone: "01700000006",
    district: "Chattogram",
    address: "Flat 4B, Agrabad, Chattogram",
  },
  {
    name: "Mehedi Hasan",
    email: "buyer3@krishihaat.com",
    password: "User@123",
    role: "user",
    phone: "01700000007",
    district: "Sylhet",
    address: "Zindabazar, Sylhet",
  },
];

const OP1 = "operator1@krishihaat.com";
const OP2 = "operator2@krishihaat.com";
const USER = "user@krishihaat.com";
const BUYER2 = "buyer2@krishihaat.com";
const BUYER3 = "buyer3@krishihaat.com";

// Crops six categories
const CROPS = [
  {
    name: "Himsagar Mango",
    category: "Fruit",
    season: "May to July",
    description: "Sweet, fibreless mango from the Barind region.",
  },
  {
    name: "Fazli Mango",
    category: "Fruit",
    season: "July to August",
    description: "Large, juicy late-season mango.",
  },
  {
    name: "Dinajpur Lychee",
    category: "Fruit",
    season: "May to June",
    description: "Fragrant, sweet lychee with a small seed.",
  },
  {
    name: "Country Guava",
    category: "Fruit",
    season: "July to September",
    description: "Crunchy, vitamin-rich guava picked fresh.",
  },
  {
    name: "Sundarbans Honey",
    category: "Honey & Dairy",
    season: "March to May",
    description: "Wild honey collected from the Sundarbans mangrove forest.",
  },
  {
    name: "Hilsa",
    category: "Fish",
    season: "July to October",
    description: "The national fish, caught fresh from the Padma river.",
  },
  {
    name: "Chinigura Rice",
    category: "Rice & Grain",
    season: "November to January",
    description: "Small-grain aromatic rice, perfect for polao.",
  },
  {
    name: "Munshiganj Potato",
    category: "Vegetable",
    season: "January to March",
    description: "Firm potatoes from the fertile Munshiganj soil.",
  },
  {
    name: "Winter Tomato",
    category: "Vegetable",
    season: "December to February",
    description: "Red, sun-ripened tomatoes of the cool season.",
  },
  {
    name: "Native Turmeric",
    category: "Spice",
    season: "December to February",
    description: "Deep yellow raw turmeric with a strong aroma.",
  },
];

const BATCHES = [
  {
    key: "B1",
    crop: "Himsagar Mango",
    operator: OP1,
    title: "Rajshahi Himsagar Mango, early harvest",
    description:
      "Hand-picked Himsagar mangoes from our family orchards in Godagari, packed in bamboo crates.",
    district: "Rajshahi",
    harvestInDays: 150,
    totalKg: 2000,
    pricePerKg: 120,
    minOrderKg: 5,
    deliveryCharge: 100,
    status: "open",
  },
  {
    key: "B2",
    crop: "Fazli Mango",
    operator: OP1,
    title: "Chapainawabganj Fazli Mango Crate",
    description:
      "Large, juicy Fazli mangoes from well tended orchards, ripened naturally without chemicals.",
    district: "Chapainawabganj",
    harvestInDays: 210,
    totalKg: 1500,
    pricePerKg: 95,
    minOrderKg: 10,
    deliveryCharge: 120,
    status: "open",
  },
  {
    key: "B3",
    crop: "Dinajpur Lychee",
    operator: OP1,
    title: "Dinajpur Bombai Lychee, premium grade",
    description:
      "Premium Bombai lychees with thin skin and a sweet, juicy bite, packed with leaves to stay fresh.",
    district: "Dinajpur",
    harvestInDays: 140,
    totalKg: 300,
    pricePerKg: 260,
    minOrderKg: 5,
    deliveryCharge: 100,
    status: "open",
  },
  {
    key: "B4",
    crop: "Himsagar Mango",
    operator: OP1,
    title: "Export Grade Himsagar Mango, first picking",
    description:
      "The first picking of the season, graded by size and packed with care for a safe journey.",
    district: "Chapainawabganj",
    harvestInDays: -15,
    totalKg: 800,
    pricePerKg: 140,
    minOrderKg: 5,
    deliveryCharge: 100,
    status: "delivered",
  },
  {
    key: "B5",
    crop: "Country Guava",
    operator: OP1,
    title: "Pirojpur Guava Basket, fresh picked",
    description:
      "Crunchy country guavas from the floating orchards of Pirojpur, picked on the morning of dispatch.",
    district: "Pirojpur",
    harvestInDays: -2,
    totalKg: 400,
    pricePerKg: 70,
    minOrderKg: 5,
    deliveryCharge: 80,
    status: "dispatched",
  },
  {
    key: "B6",
    crop: "Sundarbans Honey",
    operator: OP2,
    title: "Sundarbans Khalisha Flower Honey",
    description:
      "Pure wild honey collected by honey gatherers from the Sundarbans, bottled without heating.",
    district: "Satkhira",
    harvestInDays: 100,
    totalKg: 250,
    pricePerKg: 650,
    minOrderKg: 2,
    deliveryCharge: 120,
    status: "open",
  },
  {
    key: "B7",
    crop: "Hilsa",
    operator: OP2,
    title: "Padma River Hilsa, one kg size",
    description:
      "Fresh Padma hilsa of about one kilogram each, cleaned and packed on ice on the day of the catch.",
    district: "Chandpur",
    harvestInDays: 200,
    totalKg: 600,
    pricePerKg: 1450,
    minOrderKg: 2,
    deliveryCharge: 200,
    status: "open",
  },
  {
    key: "B8",
    crop: "Chinigura Rice",
    operator: OP2,
    title: "Dinajpur Chinigura Aromatic Rice",
    description:
      "Freshly milled Chinigura rice with a gentle aroma, sealed in clean five kilogram bags.",
    district: "Dinajpur",
    harvestInDays: 235,
    totalKg: 3000,
    pricePerKg: 135,
    minOrderKg: 10,
    deliveryCharge: 150,
    status: "open",
  },
  {
    key: "B9",
    crop: "Munshiganj Potato",
    operator: OP2,
    title: "Munshiganj Cold Storage Potato",
    description:
      "Firm, clean potatoes from Munshiganj, sorted by size and packed in sturdy jute sacks.",
    district: "Munshiganj",
    harvestInDays: -30,
    totalKg: 2500,
    pricePerKg: 38,
    minOrderKg: 25,
    deliveryCharge: 150,
    status: "delivered",
  },
  {
    key: "B10",
    crop: "Winter Tomato",
    operator: OP2,
    title: "Jashore Winter Tomato Crate",
    description:
      "Red, firm winter tomatoes from Jashore, packed in ventilated crates to avoid bruising.",
    district: "Jashore",
    harvestInDays: 90,
    totalKg: 900,
    pricePerKg: 55,
    minOrderKg: 10,
    deliveryCharge: 100,
    status: "open",
  },
  {
    key: "B11",
    crop: "Native Turmeric",
    operator: OP2,
    title: "Pabna Native Raw Turmeric",
    description:
      "Deep yellow native turmeric dug fresh from Pabna fields, rich in colour and aroma.",
    district: "Pabna",
    harvestInDays: 95,
    totalKg: 200,
    pricePerKg: 210,
    minOrderKg: 5,
    deliveryCharge: 90,
    status: "open",
  },
  {
    key: "B12",
    crop: "Sundarbans Honey",
    operator: OP2,
    title: "Mustard Blossom Honey, winter harvest",
    description:
      "Light, creamy honey from mustard blossoms. This harvest was cancelled after an early frost.",
    district: "Satkhira",
    harvestInDays: 12,
    totalKg: 150,
    pricePerKg: 700,
    minOrderKg: 2,
    deliveryCharge: 120,
    status: "cancelled",
  },
  {
    key: "B13",
    crop: "Country Guava",
    operator: OP1,
    title: "Barishal Country Guava, winter crop",
    description:
      "Crunchy country guavas from the orchards of Barishal, hand-picked at the right ripeness and packed in padded baskets.",
    district: "Barishal",
    harvestInDays: 240,
    totalKg: 700,
    pricePerKg: 78,
    minOrderKg: 5,
    deliveryCharge: 90,
    status: "open",
  },
  {
    key: "B14",
    crop: "Chinigura Rice",
    operator: OP1,
    title: "Naogaon Chinigura Rice, new season",
    description:
      "Aromatic Chinigura rice from Naogaon, freshly milled and packed in clean ten kilogram bags straight from the farm.",
    district: "Naogaon",
    harvestInDays: 195,
    totalKg: 2400,
    pricePerKg: 128,
    minOrderKg: 10,
    deliveryCharge: 160,
    status: "open",
  },
  {
    key: "B15",
    crop: "Native Turmeric",
    operator: OP2,
    title: "Bogura Native Turmeric, fresh dug",
    description:
      "Deep yellow native turmeric dug fresh from Bogura fields, cleaned and packed with its natural aroma intact.",
    district: "Bogura",
    harvestInDays: 95,
    totalKg: 1200,
    pricePerKg: 195,
    minOrderKg: 5,
    deliveryCharge: 110,
    status: "open",
  },
  {
    key: "B16",
    crop: "Winter Tomato",
    operator: OP2,
    title: "Kushtia Winter Tomato, open field",
    description:
      "Red, firm winter tomatoes grown in open fields around Kushtia, packed in ventilated crates for a safe delivery.",
    district: "Kushtia",
    harvestInDays: 105,
    totalKg: 1000,
    pricePerKg: 52,
    minOrderKg: 10,
    deliveryCharge: 100,
    status: "open",
  },
];

const STATES = {
  paid: {
    status: ORDER_STATUS.CONFIRMED,
    paymentStatus: PAYMENT_STATUS.PAID,
    record: TRANSACTION_STATUS.VALID,
  },
  dispatched: {
    status: ORDER_STATUS.DISPATCHED,
    paymentStatus: PAYMENT_STATUS.PAID,
    record: TRANSACTION_STATUS.VALID,
  },
  delivered: {
    status: ORDER_STATUS.DELIVERED,
    paymentStatus: PAYMENT_STATUS.PAID,
    record: TRANSACTION_STATUS.VALID,
  },
  refund: {
    status: ORDER_STATUS.CANCELLED,
    paymentStatus: PAYMENT_STATUS.REFUND_PENDING,
    record: TRANSACTION_STATUS.VALID,
  },
  failed: {
    status: ORDER_STATUS.FAILED,
    paymentStatus: PAYMENT_STATUS.UNPAID,
    record: TRANSACTION_STATUS.FAILED,
  },
  cancelled: {
    status: ORDER_STATUS.CANCELLED,
    paymentStatus: PAYMENT_STATUS.UNPAID,
    record: TRANSACTION_STATUS.CANCELLED,
  },
};

const KG_TAKEN = ["paid", "dispatched", "delivered", "refund"];

const ORDERS = [
  { batch: "B1", buyer: USER, qty: 20, state: "paid" },
  { batch: "B1", buyer: BUYER2, qty: 15, state: "paid" },
  { batch: "B1", buyer: BUYER3, qty: 10, state: "paid" },
  { batch: "B1", buyer: BUYER2, qty: 5, state: "failed" },
  { batch: "B2", buyer: USER, qty: 30, state: "paid" },
  { batch: "B2", buyer: BUYER2, qty: 10, state: "paid" },
  { batch: "B3", buyer: USER, qty: 150, state: "paid" },
  { batch: "B3", buyer: BUYER2, qty: 100, state: "paid" },
  { batch: "B3", buyer: BUYER3, qty: 50, state: "paid" },
  {
    batch: "B4",
    buyer: USER,
    qty: 100,
    state: "delivered",
    rating: 5,
    review: "Beautifully sweet and perfectly packed.",
  },
  {
    batch: "B4",
    buyer: BUYER2,
    qty: 60,
    state: "delivered",
    rating: 4,
    review: "Great mangoes, the delivery was one day late.",
  },
  { batch: "B4", buyer: BUYER3, qty: 30, state: "delivered" },
  { batch: "B5", buyer: BUYER3, qty: 40, state: "dispatched" },
  { batch: "B5", buyer: USER, qty: 25, state: "dispatched" },
  { batch: "B6", buyer: USER, qty: 10, state: "paid" },
  { batch: "B6", buyer: BUYER2, qty: 5, state: "paid" },
  { batch: "B7", buyer: BUYER3, qty: 6, state: "paid" },
  { batch: "B7", buyer: USER, qty: 4, state: "paid" },
  { batch: "B8", buyer: USER, qty: 50, state: "paid" },
  {
    batch: "B9",
    buyer: BUYER2,
    qty: 200,
    state: "delivered",
    rating: 5,
    review: "Clean, firm potatoes. Will order again.",
  },
  {
    batch: "B9",
    buyer: BUYER3,
    qty: 100,
    state: "delivered",
    rating: 5,
    review: "Excellent quality for the price.",
  },
  { batch: "B11", buyer: USER, qty: 120, state: "paid" },
  { batch: "B11", buyer: BUYER3, qty: 80, state: "paid" },
  { batch: "B12", buyer: BUYER2, qty: 20, state: "refund" },
  { batch: "B12", buyer: USER, qty: 10, state: "refund" },
  { batch: "B13", buyer: BUYER3, qty: 15, state: "cancelled" },
];

const run = async () => {
  await connectDB();
  await mongoose.connection.db.dropDatabase();

  await Promise.all(
    [Crop, Batch, Order, Payment].map(async (model) => {
      await model.createCollection();
      await model.syncIndexes();
    }),
  );

  console.log("Old data erased.");

  // Accounts
  for (const { verified, role, ...account } of ACCOUNTS) {
    await auth.api.signUpEmail({
      body: { ...account, role: role === "operator" ? "operator" : "user" },
    });

    const set = {};
    if (role === "admin") set.role = "admin";
    if (verified) set.isVerified = true;

    if (Object.keys(set).length > 0) {
      await User.updateOne({ email: account.email }, { $set: set });
    }

    console.log(`  account: ${account.email}`);
  }

  const users = new Map(
    (await User.find().lean()).map((user) => [user.email, user]),
  );

  // Crops
  const crops = await Crop.insertMany(
    CROPS.map((crop) => ({
      ...crop,
      image: picture(crop.name),
      isActive: true,
    })),
  );

  const cropByName = new Map(crops.map((crop) => [crop.name, crop]));

  // Batches
  const takenKg = {};

  for (const order of ORDERS) {
    if (KG_TAKEN.includes(order.state)) {
      takenKg[order.batch] = (takenKg[order.batch] || 0) + order.qty;
    }
  }

  const batchDocs = await Batch.insertMany(
    BATCHES.map((batch, index) => {
      const crop = cropByName.get(batch.crop);
      const operator = users.get(batch.operator);

      return {
        cropId: crop._id,
        cropName: crop.name,
        category: crop.category,
        title: batch.title,
        description: batch.description,
        image: crop.image,
        district: batch.district,
        harvestDate: daysFromNow(batch.harvestInDays),
        totalKg: batch.totalKg,
        availableKg: batch.totalKg - (takenKg[batch.key] || 0),
        pricePerKg: batch.pricePerKg,
        minOrderKg: batch.minOrderKg,
        deliveryCharge: batch.deliveryCharge,
        status: batch.status,
        operatorName: operator.name,
        operatorEmail: operator.email,
        farmName: operator.farmName,
        createdAt: daysFromNow(-(BATCHES.length - index)),
      };
    }),
  );

  const batchByKey = new Map(
    BATCHES.map((batch, index) => [batch.key, batchDocs[index]]),
  );

  // Orders
  const orderDocs = await Order.insertMany(
    ORDERS.map((item, index) => {
      const batch = batchByKey.get(item.batch);
      const buyer = users.get(item.buyer);
      const state = STATES[item.state];

      const totalAmount = roundMoney(
        item.qty * batch.pricePerKg + batch.deliveryCharge,
      );

      return {
        batchId: batch._id,
        batchTitle: batch.title,
        cropName: batch.cropName,
        image: batch.image,
        harvestDate: batch.harvestDate,
        operatorEmail: batch.operatorEmail,
        farmName: batch.farmName,
        buyerName: buyer.name,
        buyerEmail: buyer.email,
        buyerPhone: buyer.phone,
        deliveryAddress: buyer.address,
        deliveryDistrict: buyer.district,
        quantityKg: item.qty,
        pricePerKg: batch.pricePerKg,
        deliveryCharge: batch.deliveryCharge,
        totalAmount,
        status: state.status,
        paymentStatus: state.paymentStatus,
        tranId: generateTranId(),
        stripeSessionId: `cs_test_seed_${index + 1}`,
        usdAmountCents: Math.round((totalAmount / env.bdtToUsdRate) * 100),
        rating: item.rating,
        review: item.review,
        reviewedAt: item.rating ? daysFromNow(-1) : undefined,
        createdAt: daysFromNow(-(ORDERS.length - index)),
      };
    }),
  );

  // One payment record
  await Payment.insertMany(
    orderDocs.map((order, index) => {
      const record = STATES[ORDERS[index].state].record;
      const valid = record === TRANSACTION_STATUS.VALID;

      return {
        orderId: order._id,
        batchId: order.batchId,
        tranId: order.tranId,
        stripeSessionId: order.stripeSessionId,
        paymentIntentId: valid ? `pi_test_seed_${index + 1}` : undefined,
        amount: order.totalAmount,
        currency: "BDT",
        usdAmountCents: order.usdAmountCents,
        exchangeRate: env.bdtToUsdRate,
        status: record,
        cardType: valid ? (index % 3 === 0 ? "MASTERCARD" : "VISA") : "",
        batchTitle: order.batchTitle,
        cropName: order.cropName,
        buyerEmail: order.buyerEmail,
        operatorEmail: order.operatorEmail,
        createdAt: order.createdAt,
      };
    }),
  );

  await mongoClient.db(DB_NAME).collection("session").deleteMany({});

  console.log("");
  console.log(
    `Done: ${crops.length} crops, ${batchDocs.length} batches, ${orderDocs.length} orders.`,
  );
  console.log("");
  console.log("Demo accounts:");

  for (const account of ACCOUNTS) {
    console.log(
      `  ${account.role.padEnd(8)} ${account.email.padEnd(28)} ${account.password}`,
    );
  }
};

try {
  await run();
} catch (error) {
  console.error("Seed failed:", error);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
  await mongoClient.close();
}
