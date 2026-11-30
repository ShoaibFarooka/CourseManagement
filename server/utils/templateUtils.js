const fs = require('fs');
const path = require('path');
const handlebars = require('handlebars');
require('../helpers/handlebarsHelper');

const generateHTML = async (data, templatePath) => {
    const templateContent = fs.readFileSync(templatePath, 'utf8');
    const template = handlebars.compile(templateContent);
    const html = template({ data });
    return html;
}

const MARKETING_TEMPLATE_PATH = path.join(__dirname, '../templates/marketingEmailTemplate.hbs');
let marketingLayout = null;

// Admin-edited text (subject, heading, body, button) is plain text. Only {{name}} and
// {{email}} are filled in; anything else, braces included, is sent exactly as typed,
// so text can never fail to render. Nothing is HTML-escaped here because the layout
// escapes it once when it is inserted.
const PLACEHOLDER = /\{\{\s*(name|email)\s*\}\}/g;

const renderText = (text, variables) =>
    String(text || "").replace(PLACEHOLDER, (_, key) => variables[key] ?? "");

// Builds the marketing email for one recipient: subject, HTML and a plain-text part
// (sending both helps deliverability).
const renderMarketingEmail = (content, recipient) => {
    if (!marketingLayout) {
        marketingLayout = handlebars.compile(fs.readFileSync(MARKETING_TEMPLATE_PATH, 'utf8'));
    }

    const variables = { name: recipient.name || "there", email: recipient.email || "" };
    const subject = renderText(content.subject, variables).trim();
    const heading = renderText(content.heading, variables).trim();
    const bodyText = renderText(content.body, variables).replace(/\r\n/g, "\n").trim();
    const ctaText = renderText(content.ctaText, variables).trim();
    const ctaUrl = ctaText && content.ctaUrl ? content.ctaUrl : "";

    // Blank lines split paragraphs; single line breaks stay inside a paragraph.
    const paragraphs = bodyText
        .split(/\n\s*\n/)
        .map(paragraph => paragraph.split("\n").map(line => line.trim()))
        .filter(lines => lines.some(Boolean));

    const html = marketingLayout({
        data: { subject, heading, paragraphs, ctaText, ctaUrl, logoUrl: content.logoUrl || "" },
    });

    const text = [heading, bodyText, ctaUrl ? `${ctaText}: ${ctaUrl}` : ""]
        .filter(Boolean)
        .join("\n\n");

    return { subject, html, text };
};

module.exports = {
    generateHTML,
    renderMarketingEmail,
}
