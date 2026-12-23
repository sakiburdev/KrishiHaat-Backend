import paymentService from "./payment.service.js";
import { connectDB } from "../../config/db.js";
import { sendSuccess } from "../../lib/http-error.js";

const success = async (req, res) => {
  const { redirectUrl } = await paymentService.handleSuccess(
    req.query.session_id,
  );
  res.redirect(redirectUrl);
};

const cancel = async (req, res) => {
  const { redirectUrl } = await paymentService.handleCancel(
    req.query.tran_id,
    req.query.token,
  );
  res.redirect(redirectUrl);
};

const fail = async (req, res) => {
  const { redirectUrl } = await paymentService.handleFail(
    req.query.tran_id,
    req.query.token,
  );
  res.redirect(redirectUrl);
};

const webhook = async (req, res) => {
  await connectDB();
  const result = await paymentService.handleWebhook(
    req.body,
    req.headers["stripe-signature"],
  );
  sendSuccess(res, { message: "Webhook processed.", data: result });
};

const listMine = async (req, res) => {
  const payments = await paymentService.listMine(req.currentUser.email);
  sendSuccess(res, { message: "Your payments loaded.", data: { payments } });
};

export default { success, cancel, fail, webhook, listMine };
