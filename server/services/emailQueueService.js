const EmailLog = require("../models/emailLogModel");
const EmailCampaign = require("../models/emailCampaignModel");
const emailService = require("./emailService");
const templateUtils = require("../utils/templateUtils");

// Paced sending so Gmail doesn't flag the account: one email at a time with a short
// pause, and a longer break after every batch. Tunable from configs/.env.
const readNumber = (value, fallback) => {
    const number = parseInt(value, 10);
    return Number.isNaN(number) ? fallback : number;
};

const getSettings = () => ({
    batchSize: Math.max(1, readNumber(process.env.EMAIL_BATCH_SIZE, 20)),
    sendDelayMs: Math.max(0, readNumber(process.env.EMAIL_SEND_DELAY_MS, 3000)),
    batchDelayMs: Math.max(0, readNumber(process.env.EMAIL_BATCH_DELAY_MS, 60000)),
});

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

// Two lanes. Bulk sends are paced; single-recipient (priority) emails go out right
// away, even during a bulk batch break, without changing the bulk pace. Each lane
// only claims its own emails, so nothing is sent twice.
const LANES = {
    bulk: { filter: { status: "queued", priority: { $ne: true } }, paced: true },
    priority: { filter: { status: "queued", priority: true }, paced: false },
};

const running = { bulk: false, priority: false };

// Atomically takes the lane's oldest queued email, so it can only ever be sent once.
const claimNextEmail = (filter) =>
    EmailLog.findOneAndUpdate(
        filter,
        { $set: { status: "sending" } },
        { sort: { createdAt: 1, _id: 1 }, new: true }
    ).lean();

// Records a finished email on its campaign and closes the campaign when every
// recipient is done.
const recordResult = async (campaignId, field) => {
    const campaign = await EmailCampaign.findByIdAndUpdate(
        campaignId,
        { $inc: { [field]: 1 }, $set: { status: "sending" } },
        { new: true }
    );

    if (campaign && campaign.sentCount + campaign.failedCount >= campaign.totalRecipients) {
        await EmailCampaign.updateOne(
            { _id: campaignId, status: { $ne: "completed" } },
            { $set: { status: "completed", completedAt: new Date() } }
        );
    }
};

const sendQueuedEmail = async (log, campaignCache) => {
    try {
        let campaign = campaignCache.get(log.campaign.toString());
        if (!campaign) {
            campaign = await EmailCampaign.findById(log.campaign).lean();
            if (!campaign) throw new Error("Campaign not found");
            campaignCache.set(log.campaign.toString(), campaign);
        }

        const { subject, html, text } = templateUtils.renderMarketingEmail(campaign, log);
        await emailService.sendEmail(log.email, subject, text, html);

        await EmailLog.updateOne(
            { _id: log._id },
            { $set: { status: "sent", sentAt: new Date(), error: null }, $unset: { active: "" } }
        );
        await recordResult(log.campaign, "sentCount");
    } catch (error) {
        await EmailLog.updateOne(
            { _id: log._id },
            { $set: { status: "failed", error: error.message || "Failed to send" }, $unset: { active: "" } }
        );
        await recordResult(log.campaign, "failedCount");
    }
};

// Works through one lane until it is empty. Safe to call any time: if the lane is
// already running, its loop picks up newly queued emails.
const runLane = async (laneName) => {
    if (running[laneName]) return;
    running[laneName] = true;
    const { filter, paced } = LANES[laneName];

    try {
        const campaignCache = new Map();
        let sentInBatch = 0;

        while (true) {
            const log = await claimNextEmail(filter);
            if (!log) break;

            await sendQueuedEmail(log, campaignCache);
            if (!paced) continue;

            sentInBatch += 1;
            const { batchSize, sendDelayMs, batchDelayMs } = getSettings();
            const moreQueued = await EmailLog.exists(filter);
            if (!moreQueued) break;

            if (sentInBatch >= batchSize) {
                sentInBatch = 0;
                await sleep(batchDelayMs);
            } else {
                await sleep(sendDelayMs);
            }
        }
    } catch (error) {
        console.error(`Email queue (${laneName}) stopped with an error:`, error);
    } finally {
        running[laneName] = false;
    }

    // Emails queued while the loop was finishing would otherwise wait for the next
    // send; pick them up shortly (the delay also stops a tight loop if the database
    // is erroring).
    if (await EmailLog.exists(filter).catch(() => null)) {
        setTimeout(() => runLane(laneName), 1000);
    }
};

const processQueue = () => {
    runLane("priority");
    runLane("bulk");
};

// Called once the database is connected. An email left "sending" by a crash or
// restart may already have gone out, so it is marked failed rather than retried
// (no duplicates); then any queued emails are sent.
const resumeQueue = async () => {
    const interrupted = await EmailLog.find({ status: "sending" }, { campaign: 1 }).lean();

    for (const log of interrupted) {
        await EmailLog.updateOne(
            { _id: log._id, status: "sending" },
            { $set: { status: "failed", error: "Interrupted by a server restart" }, $unset: { active: "" } }
        );
        await recordResult(log.campaign, "failedCount");
    }

    processQueue();
};

const isProcessing = () => running.bulk || running.priority;

module.exports = {
    processQueue,
    resumeQueue,
    isProcessing,
};
