const mongoose = require("mongoose");

// One "Send Email" action by an admin: the template and the text they edited. Each
// recipient gets an emailLog entry, which is also the sending queue.
const emailCampaignSchema = new mongoose.Schema(
    {
        // Id of the email template used (older campaigns: a built-in template key).
        templateKey: {
            type: String,
            required: true,
        },
        // Template name at send time, so history reads correctly after a rename/delete.
        templateName: {
            type: String,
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
        ctaUrl: {
            type: String,
            trim: true,
            default: "",
        },
        logoUrl: {
            type: String,
            trim: true,
            default: "",
        },
        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "user",
            required: true,
        },
        totalRecipients: {
            type: Number,
            default: 0,
        },
        sentCount: {
            type: Number,
            default: 0,
        },
        failedCount: {
            type: Number,
            default: 0,
        },
        status: {
            type: String,
            enum: ["queued", "sending", "completed"],
            default: "queued",
        },
        completedAt: {
            type: Date,
            default: null,
        },
    },
    { timestamps: true }
);

const EmailCampaign = mongoose.model("email_campaign", emailCampaignSchema);

module.exports = EmailCampaign;
