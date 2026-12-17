export const DISTRICTS = [
  "Bagerhat",
  "Bandarban",
  "Barguna",
  "Barishal",
  "Bhola",
  "Bogura",
  "Brahmanbaria",
  "Chandpur",
  "Chapainawabganj",
  "Chattogram",
  "Chuadanga",
  "Cox's Bazar",
  "Cumilla",
  "Dhaka",
  "Dinajpur",
  "Faridpur",
  "Feni",
  "Gaibandha",
  "Gazipur",
  "Gopalganj",
  "Habiganj",
  "Jamalpur",
  "Jashore",
  "Jhalokathi",
  "Jhenaidah",
  "Joypurhat",
  "Khagrachhari",
  "Khulna",
  "Kishoreganj",
  "Kurigram",
  "Kushtia",
  "Lakshmipur",
  "Lalmonirhat",
  "Madaripur",
  "Magura",
  "Manikganj",
  "Meherpur",
  "Moulvibazar",
  "Munshiganj",
  "Mymensingh",
  "Naogaon",
  "Narail",
  "Narayanganj",
  "Narsingdi",
  "Natore",
  "Netrokona",
  "Nilphamari",
  "Noakhali",
  "Pabna",
  "Panchagarh",
  "Patuakhali",
  "Pirojpur",
  "Rajbari",
  "Rajshahi",
  "Rangamati",
  "Rangpur",
  "Satkhira",
  "Shariatpur",
  "Sherpur",
  "Sirajganj",
  "Sunamganj",
  "Sylhet",
  "Tangail",
  "Thakurgaon",
];

export const CROP_CATEGORIES = [
  "Fruit",
  "Vegetable",
  "Rice & Grain",
  "Fish",
  "Honey & Dairy",
  "Spice",
];

export const BATCH_STATUS = {
  OPEN: "open",
  DISPATCHED: "dispatched",
  DELIVERED: "delivered",
  CANCELLED: "cancelled",
};
export const BATCH_STATUS_LIST = Object.values(BATCH_STATUS);

export const BATCH_STATUS_TRANSITIONS = {
  [BATCH_STATUS.OPEN]: [BATCH_STATUS.DISPATCHED, BATCH_STATUS.CANCELLED],
  [BATCH_STATUS.DISPATCHED]: [BATCH_STATUS.DELIVERED],
  [BATCH_STATUS.DELIVERED]: [],
  [BATCH_STATUS.CANCELLED]: [],
};

export const ORDER_STATUS = {
  PENDING: "pending",
  CONFIRMED: "confirmed",
  DISPATCHED: "dispatched",
  DELIVERED: "delivered",
  FAILED: "failed",
  CANCELLED: "cancelled",
};
export const ORDER_STATUS_LIST = Object.values(ORDER_STATUS);

export const PAYMENT_STATUS = {
  UNPAID: "unpaid",
  PAID: "paid",
  REFUND_PENDING: "refund_pending",
};
export const PAYMENT_STATUS_LIST = Object.values(PAYMENT_STATUS);

export const TRANSACTION_STATUS = {
  VALID: "VALID",
  FAILED: "FAILED",
  CANCELLED: "CANCELLED",
};
export const TRANSACTION_STATUS_LIST = Object.values(TRANSACTION_STATUS);
