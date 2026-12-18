import { User } from "../modules/user/user.model.js";
import { AppError } from "../lib/http-error.js";
import { ROLES } from "../lib/roles.js";

const loadCurrentUser = async (req) => {
  if (!req.user?.email) {
    throw new AppError(401, "UNAUTHORIZED", "Authentication required.");
  }

  const user = await User.findOne({ email: req.user.email }).lean();
  if (!user) {
    throw new AppError(401, "UNAUTHORIZED", "Account not found.");
  }

  req.currentUser = user;
  return user;
};

const requireRole = (role) => async (req, res, next) => {
  const user = await loadCurrentUser(req);
  if (user.role !== role) {
    throw new AppError(
      403,
      "FORBIDDEN",
      "You do not have permission to access this resource.",
    );
  }
  next();
};

export const verifyUser = requireRole(ROLES.USER);
export const verifyOperator = requireRole(ROLES.OPERATOR);
export const verifyAdmin = requireRole(ROLES.ADMIN);

export const requireVerifiedOperator = (req, res, next) => {
  if (!req.currentUser?.isVerified) {
    throw new AppError(
      403,
      "OPERATOR_NOT_VERIFIED",
      "Your account is waiting for admin verification. You can manage batches after you are verified.",
    );
  }
  next();
};
