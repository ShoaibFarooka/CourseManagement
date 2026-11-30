const express = require('express');
const router = express.Router();
const userRoute = require('./userRoute');
const questionRoute = require('./questionRoute');
const courseRoute = require('./courseRoute');
const deviceRequestRoute = require('./deviceRequestRoute');
const paymentRequestRoute = require('./paymentRequestRoute');
const progressRoute = require("./progressRoute");
const plannerRoute = require("./plannerRoute");
const emailCampaignRoute = require("./emailCampaignRoute");

// Set up routes
router.use('/user', userRoute);
router.use('/question', questionRoute);
router.use('/course', courseRoute);
router.use('/device-request', deviceRequestRoute);
router.use('/payment-request', paymentRequestRoute);
router.use('/progress', progressRoute);
router.use('/planner', plannerRoute);
router.use('/email-campaign', emailCampaignRoute);
module.exports = router;