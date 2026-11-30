const mongoose = require("mongoose");

// One email to one user. Doubles as the sending queue: the worker sends "queued"
// entries in order, and "sent" entries drive the "Last emailed" column and filters.
const emailLogSchema = new mongoose.Schema(
    {
        campaign: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "email_campaign",
            required: true,
        },
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "user",
            required: true,
        },
        email: {
            type: String,
            required: true,
            trim: true,
        },
        // Recipient's name when queued, used for {{name}}.
        name: {
            type: String,
            trim: true,
            default: "",
        },
        templateKey: {
            type: String,
            required: true,
        },
        templateName: {
            type: String,
            default: "",
        },
        status: {
            type: String,
            enum: ["queued", "sending", "sent", "failed"],
            default: "queued",
        },
        error: {
            type: String,
            default: null,
        },
        sentAt: {
            type: Date,
            default: null,
        },
        // True while queued or sending; removed once the email is sent or fails. The
        // unique index on it stops a user from having two emails waiting at once.
        active: {
            type: Boolean,
        },
        // Single-recipient emails go out straight away on their own lane instead of
        // waiting behind a paced bulk send.
        priority: {
            type: Boolean,
            default: false,
        },
    },
    { timestamps: true }
);

emailLogSchema.index({ user: 1 }, { unique: true, partialFilterExpression: { active: true } });

// Each lane picks its oldest queued entry.
emailLogSchema.index({ status: 1, priority: 1, createdAt: 1 });
// Per-user lookups: last sent email, pending email, sent count.
emailLogSchema.index({ user: 1, status: 1, sentAt: -1 });
emailLogSchema.index({ campaign: 1, status: 1 });

const EmailLog = mongoose.model("email_log", emailLogSchema);

module.exports = EmailLog;
