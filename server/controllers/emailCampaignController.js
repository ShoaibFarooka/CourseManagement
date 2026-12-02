const emailCampaignService = require("../services/emailCampaignService");
const emailTemplateService = require("../services/emailTemplateService");
const User = require("../models/userModel");

// The button link goes to the admin's client (same as the password reset link), and
// the logo is served from this server's /static folder.
const getUrls = (req) => ({
    clientUrl: process.env.CLIENT_URL || req.get("origin") || "",
    serverUrl: process.env.SERVER_URL || `${req.protocol}://${req.get("host")}`,
});

const GetEmailUsers = async (req, res, next) => {
    try {
        const { page, limit, search, joined, emailStatus, purchase } = req.query;

        const result = await emailCampaignService.getEmailUsers(page, limit, { search, joined, emailStatus, purchase });

        res.status(200).json(result);
    } catch (error) {
        next(error);
    }
};

const GetTemplates = async (req, res, next) => {
    try {
        const templates = await emailTemplateService.getTemplates();
        res.status(200).json({ templates });
    } catch (error) {
        next(error);
    }
};

const PreviewEmail = async (req, res, next) => {
    try {
        const { templateId, subject, heading, body, ctaText } = req.body;
        const admin = await User.findById(req.user.id).select("name email").lean();

        const preview = await emailCampaignService.previewEmail(
            { templateId, subject, heading, body, ctaText },
            getUrls(req),
            admin
        );

        res.status(200).json(preview);
    } catch (error) {
        next(error);
    }
};

const SendEmail = async (req, res, next) => {
    try {
        const { templateId, subject, heading, body, ctaText, selection } = req.body;

        const result = await emailCampaignService.queueCampaign(
            req.user.id,
            { templateId, subject, heading, body, ctaText },
            selection,
            getUrls(req)
        );

        res.status(202).json({
            message: `${result.queued} email(s) queued and will be sent in batches.`,
            ...result,
        });
    } catch (error) {
        next(error);
    }
};

const GetCampaign = async (req, res, next) => {
    try {
        const campaign = await emailCampaignService.getCampaign(req.params.campaignId);
        res.status(200).json({ campaign });
    } catch (error) {
        next(error);
    }
};

const CreateTemplate = async (req, res, next) => {
    try {
        const { name, description, subject, heading, body, ctaText, ctaPath } = req.body;
        const template = await emailTemplateService.createTemplate({ name, description, subject, heading, body, ctaText, ctaPath });
        res.status(201).json({ message: "Template created successfully", template });
    } catch (error) {
        next(error);
    }
};

const UpdateTemplate = async (req, res, next) => {
    try {
        const { name, description, subject, heading, body, ctaText, ctaPath } = req.body;
        const template = await emailTemplateService.updateTemplate(
            req.params.templateId,
            { name, description, subject, heading, body, ctaText, ctaPath }
        );
        res.status(200).json({ message: "Template updated successfully", template });
    } catch (error) {
        next(error);
    }
};

const DeleteTemplate = async (req, res, next) => {
    try {
        await emailTemplateService.deleteTemplate(req.params.templateId);
        res.status(200).json({ message: "Template deleted successfully" });
    } catch (error) {
        next(error);
    }
};

module.exports = {
    GetEmailUsers,
    GetTemplates,
    PreviewEmail,
    SendEmail,
    GetCampaign,
    CreateTemplate,
    UpdateTemplate,
    DeleteTemplate,
};
