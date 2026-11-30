const EmailTemplate = require("../models/emailTemplateModel");
const defaultTemplates = require("../configs/emailTemplates.config");

const notFound = () => Object.assign(new Error("Email template not found"), { code: 404 });
const conflict = () => Object.assign(new Error("A template with this name already exists"), { code: 409 });

const toNameKey = (name) => String(name || "").trim().toLowerCase();

// The first time templates are needed, copy the built-in ones into the database so
// the admin can edit them like any other.
const ensureDefaultTemplates = async () => {
    if (await EmailTemplate.exists({})) return;

    try {
        await EmailTemplate.insertMany(
            defaultTemplates.map(t => ({
                name: t.name,
                nameKey: toNameKey(t.name),
                description: t.description,
                subject: t.subject,
                heading: t.heading,
                body: t.body,
                ctaText: t.ctaText,
                ctaPath: t.ctaPath,
                legacyKey: t.key,
            })),
            { ordered: false }
        );
    } catch (error) {
        // Two requests seeded at the same moment; the unique name kept one copy.
        if (error.code !== 11000 && !error.writeErrors) throw error;
    }
};

const toResponse = (t) => ({
    _id: t._id,
    name: t.name,
    description: t.description,
    subject: t.subject,
    heading: t.heading,
    body: t.body,
    ctaText: t.ctaText,
    ctaPath: t.ctaPath,
    updatedAt: t.updatedAt,
});

const getTemplates = async () => {
    await ensureDefaultTemplates();
    const templates = await EmailTemplate.find().sort({ createdAt: 1, _id: 1 }).lean();
    return templates.map(toResponse);
};

const getTemplateById = async (templateId) => {
    await ensureDefaultTemplates();
    const template = await EmailTemplate.findById(templateId).lean();
    if (!template) throw notFound();
    return template;
};

const pickFields = ({ name, description = "", subject, heading = "", body, ctaText = "", ctaPath = "/dashboard" }) => ({
    name: name.trim(),
    nameKey: toNameKey(name),
    description,
    subject,
    heading,
    body,
    ctaText,
    ctaPath: ctaPath || "/dashboard",
});

const createTemplate = async (data) => {
    await ensureDefaultTemplates();
    try {
        const template = await EmailTemplate.create(pickFields(data));
        return toResponse(template.toObject());
    } catch (error) {
        if (error.code === 11000) throw conflict();
        throw error;
    }
};

const updateTemplate = async (templateId, data) => {
    try {
        const template = await EmailTemplate.findByIdAndUpdate(
            templateId,
            { $set: pickFields(data) },
            { new: true, runValidators: true }
        ).lean();
        if (!template) throw notFound();
        return toResponse(template);
    } catch (error) {
        if (error.code === 11000) throw conflict();
        throw error;
    }
};

// Past emails keep the template's name on their own record, so deleting a template
// doesn't change the "Last emailed" history.
const deleteTemplate = async (templateId) => {
    const template = await EmailTemplate.findById(templateId).lean();
    if (!template) throw notFound();

    if ((await EmailTemplate.countDocuments()) <= 1) {
        throw Object.assign(new Error("At least one email template must remain"), { code: 400 });
    }

    await EmailTemplate.deleteOne({ _id: templateId });
};

// Name for older email logs that only stored a template key.
const getLegacyName = (key) => defaultTemplates.find(t => t.key === key)?.name || null;

module.exports = {
    getTemplates,
    getTemplateById,
    createTemplate,
    updateTemplate,
    deleteTemplate,
    getLegacyName,
};
