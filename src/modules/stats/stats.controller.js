import statsService from "./stats.service.js";
import { sendSuccess } from "../../lib/http-error.js";

const operator = async (req, res) => {
  const data = await statsService.forOperator(req.currentUser.email);
  sendSuccess(res, { message: "Operator summary loaded.", data });
};

const admin = async (req, res) => {
  const data = await statsService.forAdmin();
  sendSuccess(res, { message: "Platform summary loaded.", data });
};

export default { operator, admin };
