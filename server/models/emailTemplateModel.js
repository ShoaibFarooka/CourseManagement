const mongoose = require("mongoose");

// Email templates the admin can edit and add on the Emails page. Text fields may use
// {{name}} and {{email}}, filled in per recipient when the email is sent.
const emailTemplateSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true,
        },
        // Lower-cased name, so "Welcome" and "welcome" can't both exist.
        nameKey: {
            type: String,
            required: true,
            unique: true,
        },
        description: {
            type: String,
            trim: true,
            default: "",
        },
        subject: {
            type: String,
            required: true,
            trim: true,
        },
        heading: {
            type: String,
            trim: true,
            default: "",
        },
        body: {
            type: String,
            required: true,
        },
        ctaText: {
            type: String,
            trim: true,
            default: "",
        },
        // Page of the client app the button opens, e.g. "/dashboard".
        ctaPath: {
            type: String,
            trim: true,
            default: "/dashboard",
        },
        // Key of the built-in template this was created from (older email logs refer
        // to templates by this key).
        legacyKey: {
            type: String,
            default: null,
        },
    },
    { timestamps: true }
);

const EmailTemplate = mongoose.model("email_template", emailTemplateSchema);

module.exports = EmailTemplate;
