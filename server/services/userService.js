const User = require("../models/userModel");
const authUtils = require("../utils/authUtils");
const googleAuthUtils = require("../utils/googleAuthUtils");
const crypto = require("crypto");
const emailService = require("./emailService");

const createUser = async (userData, role) => {
  const {
    name,
    email,
    password,
    phone,
    country,
    image,
  } = userData;

  let existingUser = await User.findOne({ email });
  if (existingUser) {
    const error = new Error(
      "A user with that email has already been registered!"
    );
    error.code = 409;
    throw error;
  }

  let existingUser2 = await User.findOne({ phone });
  if (existingUser2) {
    const error = new Error(
      "A user with that phone number has already been registered!"
    );
    error.code = 409;
    throw error;
  }

  let passwordDigest = await authUtils.hashPassword(password);

  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  const otpExpiry = new Date(Date.now() + 5 * 60 * 1000);

  const user = await User.create({
    name,
    phone,
    country,
    email,
    password: passwordDigest,
    role,
    image,
    emailVerificationOTP: otp,
    otpExpiry,
    isEmailVerified: false,
  });


  await emailService.sendOTPEmail(email, otp);

  return user;
};


const verifyEmailOTP = async (email, otp) => {
  const user = await User.findOne({ email });

  if (!user) {
    const error = new Error("User not found");
    error.code = 404;
    throw error;
  }

  if (user.isEmailVerified) {
    const error = new Error("Email already verified");
    error.code = 400;
    throw error;
  }

  if (user.emailVerificationOTP !== otp) {
    const error = new Error("Invalid OTP");
    error.code = 400;
    throw error;
  }

  if (user.otpExpiry < new Date()) {
    const error = new Error("OTP expired");
    error.code = 400;
    throw error;
  }


  user.isEmailVerified = true;
  user.emailVerificationOTP = null;
  user.otpExpiry = null;
  await user.save();



  return { message: "Email verified successfully" };
};

const resendOTP = async (email) => {
  const user = await User.findOne({ email });
  if (!user) {
    const error = new Error("User not found");
    error.code = 404;
    throw error;
  }

  if (user.isEmailVerified) {
    const error = new Error("Email already verified");
    error.code = 400;
    throw error;
  }

  const newOtp = Math.floor(100000 + Math.random() * 900000).toString();
  user.emailVerificationOTP = newOtp;
  user.otpExpiry = new Date(Date.now() + 5 * 60 * 1000);

  await user.save();

  await emailService.sendOTPEmail(email, newOtp);

  return { success: true, message: "OTP resent successfully" };
};

const loginUser = async (loginData) => {
  const { email, password } = loginData;
  const user = await User.findOne({ email });
  if (!user) {
    const error = new Error("User not found!");
    error.code = 404;
    throw error;
  }

  if (user.isBlocked === true) {
    const error = new Error("Your account has been blocked. Please contact support.");
    error.code = 403;
    throw error;
  }
  // An account created through Google sign in has no password at all. Whether the
  // password form can be used is derived from the stored password itself rather than
  // from authProvider, because that flag would go stale the moment such a user sets a
  // password via Forgot Password. Without this guard bcrypt throws on the undefined
  // hash and the request fails as a 500.
  if (!user.password) {
    const error = new Error(
      "This account uses Google sign in. Use the Google button, or set a password using Forgot Password."
    );
    error.code = 400;
    throw error;
  }
  let passwordMatched = await authUtils.comparePassword(
    user.password,
    password
  );
  if (!passwordMatched) {
    const error = new Error("Invalid credentials!");
    error.code = 400;
    throw error;
  }
  if (!user.isEmailVerified && user.role !== "admin") {
    const newOtp = Math.floor(100000 + Math.random() * 900000).toString();
    user.emailVerificationOTP = newOtp;
    user.otpExpiry = new Date(Date.now() + 5 * 60 * 1000);
    await user.save();
    await emailService.sendOTPEmail(
      user.email,
      newOtp
    )
    const error = new Error(
      "Email not verified. A new OTP has been sent."
    );
    error.code = 403;
    throw error;
  }
  let payload = {
    id: user._id,
    email: user.email,
    role: user.role,
  };
  let accessToken = authUtils.createAccessToken(payload);
  let refreshToken = authUtils.createRefreshToken(payload);
  user.refreshToken = refreshToken;
  await user.save();
  return { accessToken, refreshToken, role: user.role };
};

const googleLogin = async (idToken) => {
  const payload = await googleAuthUtils.verifyGoogleIdToken(idToken);

  const email = payload.email?.trim().toLowerCase();

  if (!email) {
    const error = new Error("This Google account has no email address.");
    error.code = 400;
    throw error;
  }

  let user = await User.findOne({ email });
  if (user && user.role !== "user") {
    const error = new Error(
      "Admin accounts must sign in with email and password."
    );
    error.code = 403;
    throw error;
  }

  if (!user) {
    user = await User.create({
      name: payload.name?.trim() || email.split("@")[0],
      email,
      role: "user",
      authProvider: "google",
      isEmailVerified: true,
    });
  }

  const tokenPayload = {
    id: user._id,
    email: user.email,
    role: user.role,
  };

  const accessToken = authUtils.createAccessToken(tokenPayload);
  const newRefreshToken = authUtils.createRefreshToken(tokenPayload);

  user.refreshToken = newRefreshToken;
  await user.save();

  return { accessToken, refreshToken: newRefreshToken, role: user.role };
};

const refreshToken = async (refreshToken) => {
  if (!refreshToken) {
    const error = new Error("Refresh token not found!");
    error.code = 401;
    throw error;
  }
  const payload = authUtils.verifyRefreshToken(refreshToken);
  if (!payload?.id) {
    const error = new Error("Invalid refresh token!");
    error.code = 401;
    throw error;
  }
  const user = await User.findById(payload.id);
  if (!user || user.refreshToken !== refreshToken) {
    const error = new Error("Invalid refresh token!");
    error.code = 401;
    throw error;
  }
  const newPayload = {
    id: payload.id,
    email: payload.email,
    role: payload.role,
  };
  const newAccessToken = authUtils.createAccessToken(newPayload);
  const newRefreshToken = authUtils.createRefreshToken(newPayload);
  user.refreshToken = newRefreshToken;
  await user.save();
  return { newAccessToken, newRefreshToken };
};

const logoutUser = async (refreshToken) => {
  const payload = authUtils.verifyRefreshToken(refreshToken);
  if (payload && payload.id) {
    const user = await User.findById(payload.id);
    if (user) {
      user.refreshToken = null;
      await user.save();
    }
  }
};

const fetchUser = async (userId) => {
  const userProjection = {
    name: 1,
    email: 1,
    country: 1,
    phone: 1,
    isBlocked: 1,
    role: 1,
    image: 1,
    language: 1,
    deviceVerificationBypass: 1,
  };
  const user = await User.findById(userId, userProjection);
  if (!user) {
    const error = new Error("User not found!");
    error.code = 404;
    throw error;
  }
  user.language = user.language || 'eng';
  return user;
};

const createResetToken = async (email) => {
  const user = await User.findOne({ email });
  if (!user) {
    const error = new Error("No account found with that email");
    error.code = 404;
    throw error;
  }

  const resetToken = crypto.randomBytes(32).toString("hex");
  const resetTokenExpiry = Date.now() + 1000 * 60 * 15;

  user.resetToken = resetToken;
  user.resetTokenExpiry = resetTokenExpiry;
  await user.save();
  return { user, resetToken };
};

const verifyResetToken = async (token) => {
  const user = await User.findOne({
    resetToken: token,
    resetTokenExpiry: { $gt: Date.now() },
  });

  if (!user) {
    return { success: false, message: "Invalid or expired token" };
  }

  return { success: true, message: "Token is valid", user };
};

const resetPassword = async (token, newPassword) => {
  const user = await User.findOne({
    resetToken: token,
    resetTokenExpiry: { $gt: Date.now() },
  });

  if (!user) {
    const error = new Error("Invalid or expired token");
    error.code = 400;
    throw error;
  }

  let passwordDigest = await authUtils.hashPassword(newPassword);
  user.password = passwordDigest;
  user.resetToken = null;
  user.resetTokenExpiry = null;
  await user.save();
};

const updateUser = async (userId, updateData) => {
  const allowedFields = ["name", "phone", "country", "language"];
  const updates = {};

  allowedFields.forEach((field) => {
    if (updateData[field] !== undefined) {
      updates[field] = updateData[field];
    }
  });

  const updatedUser = await User.findByIdAndUpdate(userId, updates, { new: true, runValidators: true });
  if (!updatedUser) {
    const error = new Error("User not found!");
    error.code = 404;
    throw error;
  }

  return updatedUser;
};

const updateProfileImage = async (userId, imagePath) => {
  const user = await User.findById(userId);
  if (!user) {
    const error = new Error("User not found!");
    error.code = 404;
    throw error;
  }

  user.image = imagePath;
  await user.save();

  return user;
};


const USER_FILTERS = ["all", "demo"];
const MAX_USERS_PAGE_SIZE = 100;

// Search text is matched literally, so characters like "(" or "+" can't break the regex.
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const getAllUsers = async (
  page = 1,
  limit = 10,
  search = "",
  filter = "all"
) => {

  // Clamp paging input: page 0, negative or non-numeric values would otherwise make
  // $skip/$limit throw.
  page = Math.max(1, parseInt(page, 10) || 1);
  limit = Math.min(MAX_USERS_PAGE_SIZE, Math.max(1, parseInt(limit, 10) || 10));
  filter = USER_FILTERS.includes(filter) ? filter : "all";

  // Admin accounts are not managed from the Users page, so never return them.
  const matchStage = { role: { $ne: "admin" } };

  const searchText = typeof search === "string" ? search.trim() : "";
  if (searchText) {
    const pattern = escapeRegex(searchText);
    matchStage.$or = [
      { name: { $regex: pattern, $options: "i" } },
      { email: { $regex: pattern, $options: "i" } }
    ];
  }

  const filterStages = [{ $match: matchStage }];

  // Demo users: accounts with no payment record at all (the same rule the admin
  // table uses to show the "Demo" badge).
  if (filter === "demo") {
    filterStages.push(
      {
        $lookup: {
          from: "payments",
          let: { userId: "$_id" },
          pipeline: [
            { $match: { $expr: { $eq: ["$user", "$$userId"] } } },
            { $limit: 1 },
            { $project: { _id: 1 } }
          ],
          as: "anyPayment",
        },
      },
      { $match: { anyPayment: { $size: 0 } } },
      { $project: { anyPayment: 0 } }
    );
  }

  // One query returns the total for the filter and the requested page. Sorting by
  // _id keeps pages stable (no user repeated or skipped between pages), and the
  // heavy lookups below only run for the users on this page.
  const [result] = await User.aggregate([
    ...filterStages,
    {
      $facet: {
        total: [{ $count: "count" }],
        users: [
          { $sort: { _id: 1 } },
          { $skip: (page - 1) * limit },
          { $limit: limit },
            // Lookup payments
            {
              $lookup: {
                from: "payments",
                localField: "_id",
                foreignField: "user",
                as: "payments",
              },
            },
            // Lookup allowed devices
            {
              $lookup: {
                from: "user_allowed_devices",
                localField: "_id",
                foreignField: "user",
                as: "allowedDevicesData",
              },
            },
            // Unwind allowedDevicesData (if exists)
            {
              $addFields: {
                allowedDevices: {
                  $cond: {
                    if: { $gt: [{ $size: "$allowedDevicesData" }, 0] },
                    then: { $arrayElemAt: ["$allowedDevicesData.allowedDevices", 0] },
                    else: [],
                  },
                },
              },
            },
            // Remove temp field
            { $project: { allowedDevicesData: 0 } },
            // Lookup course and resolve part name for each payment
            {
              $lookup: {
                from: "courses",
                localField: "payments.course",
                foreignField: "_id",
                as: "coursesData",
              },
            },
            {
              $addFields: {
                payments: {
                  $map: {
                    input: "$payments",
                    as: "p",
                    in: {
                      _id: "$$p._id",
                      amount: "$$p.amount",
                      startDate: "$$p.startDate",
                      expiryDate: "$$p.expiryDate",
                      comment: "$$p.comment",
                      isCancelled: "$$p.isCancelled",
                      cancelledAt: "$$p.cancelledAt",
                      course: {
                        $let: {
                          vars: {
                            courseObj: {
                              $arrayElemAt: [
                                {
                                  $filter: {
                                    input: "$coursesData",
                                    as: "c",
                                    cond: { $eq: ["$$c._id", "$$p.course"] },
                                  },
                                },
                                0,
                              ],
                            },
                          },
                          in: { _id: "$$courseObj._id", name: "$$courseObj.name" },
                        },
                      },
                      part: {
                        $let: {
                          vars: {
                            partObj: {
                              $arrayElemAt: [
                                {
                                  $filter: {
                                    input: {
                                      $let: {
                                        vars: {
                                          courseObj: {
                                            $arrayElemAt: [
                                              {
                                                $filter: {
                                                  input: "$coursesData",
                                                  as: "c",
                                                  cond: { $eq: ["$$c._id", "$$p.course"] },
                                                },
                                              },
                                              0,
                                            ],
                                          },
                                        },
                                        in: "$$courseObj.parts",
                                      },
                                    },
                                    as: "part",
                                    cond: { $eq: ["$$part._id", "$$p.part"] },
                                  },
                                },
                                0,
                              ],
                            },
                          },
                          in: { _id: "$$partObj._id", name: { $ifNull: ["$$partObj.name", "Unknown Part"] } },
                        },
                      },
                    },
                  },
                },
              },
            },
            // Final projection
            {
              $project: {
                name: 1,
                email: 1,
                country: 1,
                isBlocked: 1,
                payments: 1,
                allowedDevices: 1,
                deviceVerificationBypass: 1,
              },
            },
        ],
      },
    },
  ]);

  const users = result?.users || [];
  const totalCount = result?.total[0]?.count || 0;
  const totalPages = Math.ceil(totalCount / limit);

  // Asked for a page past the end (e.g. users left the Demo filter by purchasing
  // while the admin was on the last page): serve the last page instead of nothing.
  if (!users.length && totalPages > 0 && page > totalPages) {
    return getAllUsers(totalPages, limit, search, filter);
  }

  return {
    users,
    currentPage: page,
    totalPages,
    totalCount,
    filter
  };
};

const blockUser = async (userId) => {
  const user = await User.findById(userId);
  if (!user) {
    const error = new Error("User not found");
    error.code = 404;
    throw error;
  }

  user.isBlocked = true;
  await user.save();

  return user;
};

const unblockUser = async (userId) => {
  const user = await User.findById(userId);
  if (!user) {
    const error = new Error("User not found");
    error.code = 404;
    throw error;
  }

  user.isBlocked = false;
  await user.save();

  return user;
};


const toggleDeviceVerificationBypass = async (userId, enabled) => {
  const user = await User.findById(userId);
  if (!user) {
    const error = new Error("User not found");
    error.code = 404;
    throw error;
  }

  user.deviceVerificationBypass = !!enabled;
  await user.save();

  return user;
};




module.exports = {
  createUser,
  verifyEmailOTP,
  resendOTP,
  loginUser,
  googleLogin,
  refreshToken,
  logoutUser,
  fetchUser,
  createResetToken,
  verifyResetToken,
  resetPassword,
  updateUser,
  updateProfileImage,
  getAllUsers,
  blockUser,
  unblockUser,
  toggleDeviceVerificationBypass
};
