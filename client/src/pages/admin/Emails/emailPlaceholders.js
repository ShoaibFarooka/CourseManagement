// Templates are stored with {{name}} / {{email}}, which the server fills in for each
// recipient. The admin never sees the braces: for one user the real details are shown,
// and for several users these labels stand in for "each user's own name/email".
export const NAME_TOKEN = "[Name]";
export const EMAIL_TOKEN = "[Email]";

const NAME_PLACEHOLDER = /\{\{\s*name\s*\}\}/g;
const EMAIL_PLACEHOLDER = /\{\{\s*email\s*\}\}/g;

// {{name}} → [Name] (for editing templates or writing to several users)
export const toTokens = (text = "") =>
    text.replace(NAME_PLACEHOLDER, NAME_TOKEN).replace(EMAIL_PLACEHOLDER, EMAIL_TOKEN);

// [Name] → {{name}} (before saving a template or sending to several users)
export const fromTokens = (text = "") =>
    text.split(NAME_TOKEN).join("{{name}}").split(EMAIL_TOKEN).join("{{email}}");

// {{name}} → the user's actual name (writing to one user)
export const fillForUser = (text = "", user = {}) =>
    text.replace(NAME_PLACEHOLDER, user.name || "").replace(EMAIL_PLACEHOLDER, user.email || "");
