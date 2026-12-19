import aiService from "./ai.service.js";
import { sendError, sendSuccess } from "../../lib/http-error.js";

const sendInvalid = (res, errors) =>
  sendError(res, 400, "VALIDATION_ERROR", "Please check your input.", errors);

const chat = async (req, res) => {
  const result = await aiService.chat(req.currentUser, req.body ?? {});
  if (result.status === "invalid") return sendInvalid(res, result.errors);

  sendSuccess(res, { message: "Answer ready.", data: { reply: result.reply } });
};

const batchDescription = async (req, res) => {
  const result = await aiService.writeDescription(
    req.currentUser,
    req.body ?? {},
  );
  if (result.status === "invalid") return sendInvalid(res, result.errors);

  sendSuccess(res, {
    message: "Description ready.",
    data: { description: result.description },
  });
};

export default { chat, batchDescription };
