const yup = require("yup");


const registerSchema = yup.object().shape({
  name: yup.string().trim().optional(),
  email: yup.string().trim().email('Invalid email address').required('Email is required'),
  password: yup.string().trim().required('Password is required'),
  country: yup.string().trim().optional(),
  phone: yup.string().trim().optional(),
});

const loginSchema = yup.object().shape({
  email: yup
    .string()
    .email("Invalid email address")
    .trim()
    .required("Email is required"),
  password: yup.string().trim().required("Password is required"),
});

const googleLoginSchema = yup.object().shape({
  idToken: yup.string().trim().required("idToken is required"),
});

const forgotPasswordSchema = yup.object().shape({
  email: yup.string().email('Invalid email address').trim().required('Email is required'),
});

const resetPasswordSchema = yup.object().shape({
  token: yup.string().trim().required('Token is required'),
  newPassword: yup.string().trim().required('New Password is required'),
});


const contactSchema = yup.object().shape({
  name: yup
    .string()
    .trim()
    .required("Name is required")
    .min(2, "Name must be at least 2 characters"),
  email: yup
    .string()
    .trim()
    .email("Invalid email address")
    .required("Email is required"),
  subject: yup
    .string()
    .trim()
    .required(),
  question: yup
    .string()
    .trim()
    .required("Message is required")
    .min(10, "Message must be at least 10 characters"),
});

const updateUserSchema = yup.object().shape({
  name: yup.string().trim().optional(),
  phone: yup
    .string()
    .trim()
    .matches(/^\+?\d{7,15}$/, "Invalid phone number")
    .optional(),
  country: yup.string().trim().optional(),
  language: yup.string().trim().optional(),
});

// Admin Users list: paging, search and the All/Demo filter (query string values).
const getAllUsersQuerySchema = yup.object().shape({
  page: yup.number().typeError("page must be a number").integer().min(1).optional(),
  limit: yup.number().typeError("limit must be a number").integer().min(1).max(100).optional(),
  search: yup.string().max(100, "search is too long").optional(),
  filter: yup.string().oneOf(["all", "demo"], "filter must be all or demo").optional(),
});

module.exports = {
  getAllUsersQuerySchema,
  loginSchema,
  googleLoginSchema,
  registerSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  contactSchema,
  updateUserSchema,
};

