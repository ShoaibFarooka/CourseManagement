const mongoose = require("mongoose");
const User = require("../models/userModel");
const EmailLog = require("../models/emailLogModel");
const EmailCampaign = require("../models/emailCampaignModel");
const templateUtils = require("../utils/templateUtils");
const emailQueueService = require("./emailQueueService");
const emailTemplateService = require("./emailTemplateService");

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_PAGE_SIZE = 100;

// Gmail allows roughly 500 messages a day on a regular account, so one send is capped.
const getMaxRecipients = () =>
    Math.max(1, parseInt(process.env.EMAIL_MAX_RECIPIENTS_PER_SEND, 10) || 500);

const JOINED_FILTERS = { all: null, "10": 10, "15": 15, "30": 30 };
const EMAIL_STATUS_FILTERS = ["all", "never", "recent", "sent-10", "sent-15", "sent-30"];
// Payment status, same rules as the admin Users table: demo = no payment record;
// active = a payment that isn't cancelled or expired; expired = non-cancelled payments
// that have all expired; cancelled = every payment cancelled. "purchased" = any of the
// last three.
const PURCHASE_FILTERS = ["demo", "purchased", "active", "expired", "cancelled", "all"];
const RECENT_DAYS = 10;

const daysAgo = (days) => new Date(Date.now() - days * DAY_MS);
const daysSince = (date) => (date ? Math.floor((Date.now() - new Date(date).getTime()) / DAY_MS) : null);
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const badRequest = (message) => Object.assign(new Error(message), { code: 400 });

const normalizeFilters = (filters = {}) => ({
    search: typeof filters.search === "string" ? filters.search.trim() : "",
    joined: Object.hasOwn(JOINED_FILTERS, String(filters.joined)) ? String(filters.joined) : "all",
    emailStatus: EMAIL_STATUS_FILTERS.includes(filters.emailStatus) ? filters.emailStatus : "all",
    purchase: PURCHASE_FILTERS.includes(filters.purchase) ? filters.purchase : "demo",
});

// The audience: users who aren't admins or blocked, with whether they have purchased,
// their latest sent email and whether an email is already waiting in the queue.
// Filters narrow it down; by default only demo users (no payment record, same rule as
// the admin Users page).
const buildAudienceStages = (filters, extraMatch = {}) => {
    const { search, joined, emailStatus, purchase } = normalizeFilters(filters);

    const match = { role: { $ne: "admin" }, isBlocked: { $ne: true }, ...extraMatch };

    if (search) {
        const pattern = escapeRegex(search);
        match.$or = [
            { name: { $regex: pattern, $options: "i" } },
            { email: { $regex: pattern, $options: "i" } },
        ];
    }

    if (JOINED_FILTERS[joined]) {
        match.createdAt = { $gte: daysAgo(JOINED_FILTERS[joined]) };
    }

    const stages = [
        { $match: match },
        {
            $lookup: {
                from: "payments",
                let: { userId: "$_id" },
                pipeline: [
                    { $match: { $expr: { $eq: ["$user", "$$userId"] } } },
                    { $project: { _id: 0, isCancelled: 1, expiryDate: 1 } },
                ],
                as: "payments",
            },
        },
        {
            $addFields: {
                paymentStatus: {
                    $switch: {
                        branches: [
                            { case: { $eq: [{ $size: "$payments" }, 0] }, then: "demo" },
                            {
                                // Not cancelled, and no expiry or expiry still ahead.
                                case: {
                                    $anyElementTrue: [{
                                        $map: {
                                            input: "$payments",
                                            as: "p",
                                            in: {
                                                $and: [
                                                    { $ne: ["$$p.isCancelled", true] },
                                                    { $or: [{ $eq: [{ $ifNull: ["$$p.expiryDate", null] }, null] }, { $gt: ["$$p.expiryDate", new Date()] }] },
                                                ],
                                            },
                                        },
                                    }],
                                },
                                then: "active",
                            },
                            {
                                case: { $allElementsTrue: [{ $map: { input: "$payments", as: "p", in: { $eq: ["$$p.isCancelled", true] } } }] },
                                then: "cancelled",
                            },
                        ],
                        default: "expired",
                    },
                },
            },
        },
        { $addFields: { hasPurchased: { $ne: ["$paymentStatus", "demo"] } } },
        ...(purchase === "all"
            ? []
            : purchase === "purchased"
                ? [{ $match: { hasPurchased: true } }]
                : [{ $match: { paymentStatus: purchase } }]),
        {
            $lookup: {
                from: "email_logs",
                let: { userId: "$_id" },
                pipeline: [
                    { $match: { $expr: { $and: [{ $eq: ["$user", "$$userId"] }, { $eq: ["$status", "sent"] }] } } },
                    { $sort: { sentAt: -1 } },
                    { $limit: 1 },
                    { $project: { sentAt: 1, templateKey: 1, templateName: 1 } },
                ],
                as: "lastEmail",
            },
        },
        {
            $lookup: {
                from: "email_logs",
                let: { userId: "$_id" },
                pipeline: [
                    { $match: { $expr: { $and: [{ $eq: ["$user", "$$userId"] }, { $in: ["$status", ["queued", "sending"]] }] } } },
                    { $limit: 1 },
                    { $project: { _id: 1 } },
                ],
                as: "pendingEmail",
            },
        },
        {
            $addFields: {
                lastEmailedAt: { $ifNull: [{ $arrayElemAt: ["$lastEmail.sentAt", 0] }, null] },
                lastTemplateKey: { $ifNull: [{ $arrayElemAt: ["$lastEmail.templateKey", 0] }, null] },
                lastTemplateName: { $ifNull: [{ $arrayElemAt: ["$lastEmail.templateName", 0] }, null] },
                hasPendingEmail: { $gt: [{ $size: "$pendingEmail" }, 0] },
            },
        },
        { $project: { payments: 0, lastEmail: 0, pendingEmail: 0 } },
    ];

    if (emailStatus === "never") {
        stages.push({ $match: { lastEmailedAt: null } });
    } else if (emailStatus === "recent") {
        stages.push({ $match: { lastEmailedAt: { $gte: daysAgo(RECENT_DAYS) } } });
    } else if (emailStatus.startsWith("sent-")) {
        const days = Number(emailStatus.split("-")[1]);
        stages.push({ $match: { lastEmailedAt: { $ne: null, $lt: daysAgo(days) } } });
    }

    return stages;
};


const getEmailUsers = async (page = 1, limit = 10, filters = {}) => {
    page = Math.max(1, parseInt(page, 10) || 1);
    limit = Math.min(MAX_PAGE_SIZE, Math.max(1, parseInt(limit, 10) || 10));
    const normalized = normalizeFilters(filters);

    // One query returns the filtered total and the page, newest sign-ups first.
    const [result] = await User.aggregate([
        ...buildAudienceStages(normalized),
        {
            $facet: {
                total: [{ $count: "count" }],
                users: [
                    { $sort: { createdAt: -1, _id: -1 } },
                    { $skip: (page - 1) * limit },
                    { $limit: limit },
                    {
                        $lookup: {
                            from: "email_logs",
                            let: { userId: "$_id" },
                            pipeline: [
                                { $match: { $expr: { $and: [{ $eq: ["$user", "$$userId"] }, { $eq: ["$status", "sent"] }] } } },
                                { $count: "count" },
                            ],
                            as: "sentCount",
                        },
                    },
                    {
                        $project: {
                            name: 1,
                            email: 1,
                            createdAt: 1,
                            lastEmailedAt: 1,
                            lastTemplateKey: 1,
                            lastTemplateName: 1,
                            hasPendingEmail: 1,
                            hasPurchased: 1,
                            paymentStatus: 1,
                            emailsSent: { $ifNull: [{ $arrayElemAt: ["$sentCount.count", 0] }, 0] },
                        },
                    },
                ],
            },
        },
    ]);

    const totalCount = result?.total[0]?.count || 0;
    const totalPages = Math.ceil(totalCount / limit);

    // Past the last page (users bought a course or got emailed meanwhile): serve the
    // last page instead of an empty one.
    if (!result?.users.length && totalPages > 0 && page > totalPages) {
        return getEmailUsers(totalPages, limit, normalized);
    }

    const users = (result?.users || []).map(user => ({
        ...user,
        joinedDaysAgo: daysSince(user.createdAt),
        lastEmailedDaysAgo: daysSince(user.lastEmailedAt),
        // Older logs only have a built-in template key.
        lastTemplateName: user.lastTemplateName || emailTemplateService.getLegacyName(user.lastTemplateKey) || null,
    }));

    return { users, currentPage: page, totalPages, totalCount, filters: normalized };
};

// Builds what gets stored on the campaign from the chosen template and the admin's
// edited text. The button link is the client's URL plus the template's page path.
const buildCampaignContent = async ({ templateId, subject, heading = "", body, ctaText = "" }, { clientUrl, serverUrl }) => {
    const template = await emailTemplateService.getTemplateById(templateId).catch((error) => {
        if (error.code === 404) throw badRequest("Unknown email template");
        throw error;
    });

    return {
        templateKey: template._id.toString(),
        templateName: template.name,
        subject,
        heading,
        body,
        ctaText,
        ctaUrl: ctaText && clientUrl ? `${clientUrl.replace(/\/+$/, "")}${template.ctaPath || ""}` : "",
        logoUrl: serverUrl ? `${serverUrl.replace(/\/+$/, "")}/static/images/logo.png` : "",
    };
};

const previewEmail = async (input, urls, admin) => {
    const content = await buildCampaignContent(input, urls);
    return templateUtils.renderMarketingEmail(content, { name: admin?.name || "Student", email: admin?.email || "" });
};

// Who an email goes to. "selected" = the ticked users; "filter" = everyone matching
// the filters (Select all), minus any the admin unticked. Admins and blocked users
// never qualify, whatever ids are sent.
const resolveRecipients = async (selection) => {
    const toIds = (ids = []) => [...new Set(ids.map(String))].map(id => new mongoose.Types.ObjectId(id));

    let stages;
    if (selection.mode === "selected") {
        stages = buildAudienceStages({ purchase: "all" }, { _id: { $in: toIds(selection.userIds) } });
    } else {
        const excluded = toIds(selection.excludeIds);
        stages = buildAudienceStages(selection.filters, excluded.length ? { _id: { $nin: excluded } } : {});
    }

    return User.aggregate([
        ...stages,
        { $sort: { createdAt: -1, _id: -1 } },
        { $project: { name: 1, email: 1, hasPendingEmail: 1 } },
    ]);
};

const queueCampaign = async (adminId, input, selection, urls) => {
    const content = await buildCampaignContent(input, urls);

    const candidates = await resolveRecipients(selection);
    const recipients = candidates.filter(user => !user.hasPendingEmail && user.email);
    let skipped = candidates.length - recipients.length;

    if (!recipients.length) {
        throw badRequest(
            candidates.length
                ? "Every selected user already has an email waiting to be sent."
                : "No eligible users to email. Admins and blocked users can't be emailed."
        );
    }

    const maxRecipients = getMaxRecipients();
    if (recipients.length > maxRecipients) {
        throw badRequest(
            `You can email at most ${maxRecipients} users at once (${recipients.length} selected). Narrow the filters and send in parts.`
        );
    }

    const campaign = await EmailCampaign.create({
        ...content,
        createdBy: adminId,
        totalRecipients: recipients.length,
    });

    let queued = recipients.length;
    try {
        await EmailLog.insertMany(
            recipients.map(user => ({
                campaign: campaign._id,
                user: user._id,
                email: user.email,
                name: user.name,
                templateKey: content.templateKey,
                templateName: content.templateName,
                status: "queued",
                active: true,
                // One recipient: send now instead of waiting behind a bulk send.
                priority: recipients.length === 1,
            })),
            { ordered: false }
        );
    } catch (error) {
        // A user got queued by another send at the same moment: the unique index
        // rejected the duplicates. Keep the rest.
        if (error.code !== 11000 && !error.writeErrors) {
            await EmailCampaign.deleteOne({ _id: campaign._id });
            throw error;
        }
        queued = error.insertedDocs?.length ?? error.result?.insertedCount ?? 0;
        skipped += recipients.length - queued;
    }

    if (queued === 0) {
        await EmailCampaign.deleteOne({ _id: campaign._id });
        throw badRequest("Every selected user already has an email waiting to be sent.");
    }

    if (queued !== recipients.length) {
        await EmailCampaign.updateOne({ _id: campaign._id }, { $set: { totalRecipients: queued } });
    }

    emailQueueService.processQueue();

    return { campaignId: campaign._id, queued, skipped };
};

const getCampaign = async (campaignId) => {
    const campaign = await EmailCampaign.findById(campaignId).lean();
    if (!campaign) throw Object.assign(new Error("Campaign not found"), { code: 404 });

    return {
        _id: campaign._id,
        templateKey: campaign.templateKey,
        templateName: campaign.templateName || emailTemplateService.getLegacyName(campaign.templateKey) || "",
        subject: campaign.subject,
        status: campaign.status,
        totalRecipients: campaign.totalRecipients,
        sentCount: campaign.sentCount,
        failedCount: campaign.failedCount,
        pendingCount: Math.max(0, campaign.totalRecipients - campaign.sentCount - campaign.failedCount),
        createdAt: campaign.createdAt,
        completedAt: campaign.completedAt,
    };
};

module.exports = {
    JOINED_FILTERS,
    EMAIL_STATUS_FILTERS,
    PURCHASE_FILTERS,
    getEmailUsers,
    previewEmail,
    queueCampaign,
    getCampaign,
};
