const userService = require("../services/userService.js");
const path = require('path');
const emailService = require('../services/emailService');
const templateUtils = require('../utils/templateUtils');


const RegisterUser = async (req, res, next) => {
  try {
    const data = { ...req.body };
    const user = await userService.createUser(data, "user");
    res.status(201).json({ message: "User registered successfully", user });
  } catch (error) {
    next(error);
  }
};

const VerifyEmailOTP = async (req, res, next) => {
  try {
    const { email, otp } = req.body;

    if (!email || !otp) {
      return res.status(400).json({ message: "Email and OTP are required" });
    }

    const result = await userService.verifyEmailOTP(email, otp);

    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

const ResendOTP = async (req, res, next) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ message: "Email is required" });
    }

    const result = await userService.resendOTP(email);

    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};


const Login = async (req, res, next) => {
  try {
    const data = { ...req.body };
    const { accessToken, refreshToken, role } = await userService.loginUser(data);
    res.cookie("refreshToken", refreshToken, {
      httpOnly: true,
      secure: true,
      sameSite: "Strict",
    });
    res.status(200).json({ token: accessToken, role });
  } catch (error) {
    next(error);
  }
};

const GoogleLogin = async (req, res, next) => {
  try {
    const { idToken } = req.body;
    const { accessToken, refreshToken, role } = await userService.googleLogin(
      idToken
    );
    res.cookie("refreshToken", refreshToken, {
      httpOnly: true,
      secure: true,
      sameSite: "Strict",
    });
    res.status(200).json({ token: accessToken, role });
  } catch (error) {
    next(error);
  }
};

const RefreshToken = async (req, res, next) => {
  try {
    const refreshToken = req.cookies?.refreshToken;
    const { newAccessToken, newRefreshToken } = await userService.refreshToken(
      refreshToken
    );
    res.cookie("refreshToken", newRefreshToken, {
      httpOnly: true,
      secure: true,
      sameSite: "Strict",
    });
    res.status(200).json({ token: newAccessToken });
  } catch (error) {
    next(error);
  }
};

const Logout = async (req, res, next) => {
  try {
    const refreshToken = req.cookies?.refreshToken;
    if (refreshToken) {
      await userService.logoutUser(refreshToken);
    }
    res.clearCookie("refreshToken", {
      httpOnly: true,
      secure: true,
      sameSite: "Strict",
    });
    res.status(200).json({ message: "Logged out successfully" });
  } catch (error) {
    next(error);
  }
};

const FetchUserInfo = async (req, res, next) => {
  try {
    const userId = req.user?.id;
    const user = await userService.fetchUser(userId);
    res.status(200).json({ user });
  } catch (error) {
    next(error);
  }
};

const ForgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    const { user, resetToken } = await userService.createResetToken(email);
    const CLIENT_URL = req.get('origin');
    const resetLink = `${CLIENT_URL}/reset-password?token=${resetToken}`;
    const templatePath = path.join(__dirname, '../templates/resetPasswordEmailTemplate.hbs');
    const data = {
      companyLogo: "http://localhost:5222/static/images/logo.png",
      userName: user.name,
      resetLink
    };
    const htmlContent = await templateUtils.generateHTML(data, templatePath);
    await emailService.sendEmail(user.email, 'Password Reset Request', null, htmlContent);
    res.status(200).json({ message: 'Reset password link sent!' });
  } catch (error) {
    next(error);
  }
};

const VerifyResetToken = async (req, res, next) => {
  try {
    const { token } = req.params;
    const result = await userService.verifyResetToken(token);

    if (!result.success) {
      return res.status(400).json(result);
    }

    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};


const ResetPassword = async (req, res, next) => {
  try {
    const { token, newPassword } = req.body;
    await userService.resetPassword(token, newPassword);
    res.status(200).json({ message: "Password updated successfully!" });
  } catch (error) {
    next(error);
  }
};
const Contact = async (req, res, next) => {
  try {
    const { name, email, subject, question } = req.body;

    if (!name || !email || !subject || !question) {
      return res.status(400).json({ message: "All fields are required." });
    }

    await emailService.saveMessage({ name, email, subject, question });

    res.status(200).json({ message: "✅ Your message has been sent successfully!" });
  } catch (error) {
    console.error("❌ Error sending contact email:", error);
    next(error);
  }
};


const updateUser = async (req, res, next) => {
  try {
    const userId = req.user?.id;
    const updateData = req.body;

    const updatedUser = await userService.updateUser(userId, updateData);

    res.status(200).json({
      success: true,
      message: "User information updated successfully",
      data: {
        id: updatedUser._id,
        name: updatedUser.name,
        phone: updatedUser.phone,
        country: updatedUser.country,
        language: updateUser.language,
      },
    });
  } catch (error) {
    next(error)
  }
};

const updateProfileImage = async (req, res, next) => {
  try {
    const userId = req.user?.id;
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "No image file uploaded",
      });
    }



    const imagePath = `/static/uploads/${req.file.filename}`;

    const updatedUser = await userService.updateProfileImage(userId, imagePath);

    res.status(200).json({
      success: true,
      message: "Profile image updated successfully",
      data: {
        id: updatedUser._id,
        image: updatedUser.image,
      },
    });
  } catch (error) {
    next(error);
  }
};


const GetAllUsers = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const search = req.query.search || "";
    const filter = req.query.filter || "all";

    const result = await userService.getAllUsers(
      page,
      limit,
      search,
      filter
    );

    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

const BlockUser = async (req, res, next) => {
  try {
    const { userId } = req.params;
    const user = await userService.blockUser(userId);

    res.status(200).json({
      message: "User blocked successfully.",
      user,
    });
  } catch (error) {
    next(error);
  }
};


const UnblockUser = async (req, res, next) => {
  try {
    const { userId } = req.params;
    const user = await userService.unblockUser(userId);

    res.status(200).json({
      message: "User unblocked successfully.",
      user,
    });
  } catch (error) {
    next(error);
  }
};


const toggleDeviceVerificationBypass = async (req, res, next) => {
  try {
    const { userId } = req.params;
    const { enabled } = req.body;

    const user = await userService.toggleDeviceVerificationBypass(userId, enabled);

    res.status(200).json({
      message: `Device verification ${enabled ? "bypass enabled" : "bypass disabled"} successfully`,
      user,
    });
  } catch (error) {
    next(error);
  }
};



module.exports = {
  RegisterUser,
  VerifyEmailOTP,
  ResendOTP,
  Login,
  GoogleLogin,
  RefreshToken,
  Logout,
  FetchUserInfo,
  ForgotPassword,
  VerifyResetToken,
  ResetPassword,
  Contact,
  updateUser,
  updateProfileImage,
  GetAllUsers,
  BlockUser,
  UnblockUser,
  toggleDeviceVerificationBypass
};
