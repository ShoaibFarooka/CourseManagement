const router = require("express").Router();
const controller = require("../controllers/emailCampaignController");
const authMiddleware = require("../middleware/authMiddleware");
const validationMiddleware = require("../middleware/validationMiddleware");
const emailCampaignSchemas = require("../validationSchemas/emailCampaignSchemas");

// Admin Emails page: demo users list, templates, preview and batched sending.

router.get(
    "/users",
    authMiddleware.authenticateRequest,
    authMiddleware.verifyRole(["admin"]),
    validationMiddleware.validateQuery(emailCampaignSchemas.emailUsersQuerySchema),
    controller.GetEmailUsers
);

router.get(
    "/templates",
    authMiddleware.authenticateRequest,
    authMiddleware.verifyRole(["admin"]),
    controller.GetTemplates
);

router.post(
    "/templates",
    authMiddleware.authenticateRequest,
    authMiddleware.verifyRole(["admin"]),
    validationMiddleware.validateBody(emailCampaignSchemas.templateSchema),
    controller.CreateTemplate
);

router.put(
    "/templates/:templateId",
    authMiddleware.authenticateRequest,
    authMiddleware.verifyRole(["admin"]),
    validationMiddleware.validateParams(emailCampaignSchemas.templateIdSchema),
    validationMiddleware.validateBody(emailCampaignSchemas.templateSchema),
    controller.UpdateTemplate
);

router.delete(
    "/templates/:templateId",
    authMiddleware.authenticateRequest,
    authMiddleware.verifyRole(["admin"]),
    validationMiddleware.validateParams(emailCampaignSchemas.templateIdSchema),
    controller.DeleteTemplate
);

router.post(
    "/preview",
    authMiddleware.authenticateRequest,
    authMiddleware.verifyRole(["admin"]),
    validationMiddleware.validateBody(emailCampaignSchemas.previewEmailSchema),
    controller.PreviewEmail
);

router.post(
    "/send",
    authMiddleware.authenticateRequest,
    authMiddleware.verifyRole(["admin"]),
    validationMiddleware.validateBody(emailCampaignSchemas.sendEmailSchema),
    controller.SendEmail
);

router.get(
    "/campaigns/:campaignId",
    authMiddleware.authenticateRequest,
    authMiddleware.verifyRole(["admin"]),
    validationMiddleware.validateParams(emailCampaignSchemas.campaignIdSchema),
    controller.GetCampaign
);

module.exports = router;
