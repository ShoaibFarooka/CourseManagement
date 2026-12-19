const yup = require("yup");

const objectId = yup.string().matches(/^[a-f\d]{24}$/i, "Invalid id");

const JOINED = ["all", "10", "15", "30"];
const EMAIL_STATUS = ["all", "never", "recent", "sent-10", "sent-15", "sent-30"];

const filterFields = {
    search: yup.string().max(100, "search is too long").optional(),
    joined: yup.string().oneOf(JOINED, "joined must be all, 10, 15 or 30").optional(),
    emailStatus: yup.string().oneOf(EMAIL_STATUS, "Invalid email status filter").optional(),
    purchase: yup.string().oneOf(["demo", "purchased", "active", "expired", "cancelled", "all"], "Invalid purchase filter").optional(),
};

const emailUsersQuerySchema = yup.object().shape({
    page: yup.number().typeError("page must be a number").integer().min(1).optional(),
    limit: yup.number().typeError("limit must be a number").integer().min(1).max(100).optional(),
    ...filterFields,
});

const contentFields = {
    templateId: objectId.required("Choose a template"),
    subject: yup.string().trim().required("Subject is required").max(200, "Subject is too long"),
    heading: yup.string().max(200, "Heading is too long").optional(),
    body: yup.string().trim().required("Message is required").max(5000, "Message is too long"),
    ctaText: yup.string().max(60, "Button text is too long").optional(),
};

const previewEmailSchema = yup.object().shape(contentFields);

const sendEmailSchema = yup.object().shape({
    ...contentFields,
    selection: yup
        .object()
        .shape({
            mode: yup.string().oneOf(["selected", "filter"], "selection.mode must be selected or filter").required(),
            userIds: yup.array().of(objectId).max(500, "Too many users selected").when("mode", {
                is: "selected",
                then: (schema) => schema.min(1, "Select at least one user").required("Select at least one user"),
            }),
            excludeIds: yup.array().of(objectId).max(5000).optional(),
            filters: yup.object().shape(filterFields).optional(),
        })
        .required("selection is required"),
});

const campaignIdSchema = yup.object().shape({
    campaignId: objectId.required(),
});

// Button link: a page path inside the client app.
const ctaPath = yup
    .string()
    .matches(/^\/[A-Za-z0-9\-_/]*$/, "Button link must be a page path like /dashboard")
    .max(100)
    .optional();

const templateSchema = yup.object().shape({
    name: yup.string().trim().required("Template name is required").max(80, "Template name is too long"),
    description: yup.string().max(200, "Description is too long").optional(),
    subject: yup.string().trim().required("Subject is required").max(200, "Subject is too long"),
    heading: yup.string().max(200, "Heading is too long").optional(),
    body: yup.string().trim().required("Message is required").max(5000, "Message is too long"),
    ctaText: yup.string().max(60, "Button text is too long").optional(),
    ctaPath,
});

const templateIdSchema = yup.object().shape({
    templateId: objectId.required(),
});

module.exports = {
    emailUsersQuerySchema,
    previewEmailSchema,
    sendEmailSchema,
    campaignIdSchema,
    templateSchema,
    templateIdSchema,
};
