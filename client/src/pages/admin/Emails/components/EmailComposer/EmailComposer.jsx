import { useEffect, useState } from 'react';
import { message } from 'antd';
import emailCampaignService from '../../../../../services/emailCampaignService';
import { NAME_TOKEN, EMAIL_TOKEN, toTokens, fromTokens, fillForUser } from '../../emailPlaceholders';
import './EmailComposer.css';

export const getErrorMessage = (error, fallback) => {
    const data = error?.response?.data;
    if (data?.details && typeof data.details === "object") {
        const first = Object.values(data.details).find(v => typeof v === "string");
        if (first) return first;
    }
    return data?.error || data?.message || fallback;
};

const TEXT_FIELDS = ["subject", "heading", "body", "ctaText"];

// Pick a template, edit its text, preview it, and send. With one recipient the
// template is filled in with their real name and email; with several, [Name] and
// [Email] stand in and the server fills them in for each user.
const EmailComposer = ({ recipient, recipientLabel, onSend, onClose }) => {
    const isSingle = !!recipient;

    const [templates, setTemplates] = useState([]);
    const [templateId, setTemplateId] = useState("");
    const [fields, setFields] = useState({ subject: "", heading: "", body: "", ctaText: "" });
    const [previewHtml, setPreviewHtml] = useState("");
    const [previewSubject, setPreviewSubject] = useState("");
    const [loadingPreview, setLoadingPreview] = useState(false);
    const [sending, setSending] = useState(false);

    const forDisplay = (text) => (isSingle ? fillForUser(text, recipient) : toTokens(text));

    const applyTemplate = (template) => {
        setTemplateId(template._id);
        setFields(Object.fromEntries(TEXT_FIELDS.map(f => [f, forDisplay(template[f] || "")])));
        setPreviewHtml("");
    };

    useEffect(() => {
        const fetchTemplates = async () => {
            try {
                const res = await emailCampaignService.getTemplates();
                setTemplates(res.templates || []);
                if (res.templates?.length) applyTemplate(res.templates[0]);
            } catch (error) {
                message.error(getErrorMessage(error, "Failed to load email templates"));
            }
        };
        fetchTemplates();
    }, []);

    const handleTemplateChange = (e) => {
        const template = templates.find(t => t._id === e.target.value);
        if (template) applyTemplate(template);
    };

    const setField = (field) => (e) => setFields(prev => ({ ...prev, [field]: e.target.value }));

    // What the server receives: for several users, the labels go back to {{name}} /
    // {{email}}; for one user the text is already final.
    const buildContent = () => ({
        templateId,
        ...Object.fromEntries(TEXT_FIELDS.map(f => [f, isSingle ? fields[f] : fromTokens(fields[f])])),
    });

    const selectedTemplate = templates.find(t => t._id === templateId);

    const handlePreview = async () => {
        try {
            setLoadingPreview(true);
            const res = await emailCampaignService.previewEmail(buildContent());
            setPreviewSubject(res.subject);
            setPreviewHtml(res.html);
        } catch (error) {
            message.error(getErrorMessage(error, "Failed to build the preview"));
        } finally {
            setLoadingPreview(false);
        }
    };

    const handleSend = async () => {
        if (!fields.subject.trim() || !fields.body.trim()) {
            message.warning("Subject and message are required.");
            return;
        }
        try {
            setSending(true);
            await onSend(buildContent());
        } catch (error) {
            message.error(getErrorMessage(error, "Failed to send the email"));
        } finally {
            setSending(false);
        }
    };

    return (
        <div className="email-composer">
            <h2 className="heading-lg composer-title">Send Email</h2>
            <div className="composer-recipients">To: <strong>{recipientLabel}</strong></div>

            {!isSingle && (
                <div className="composer-note">
                    <strong>{NAME_TOKEN}</strong> and <strong>{EMAIL_TOKEN}</strong> are filled in with each
                    user's own name and email automatically when the email is sent.
                </div>
            )}

            <div className="composer-field">
                <label>Template</label>
                <select className="global-select" value={templateId} onChange={handleTemplateChange}>
                    {templates.map(t => (
                        <option key={t._id} value={t._id}>{t.name}</option>
                    ))}
                </select>
                {selectedTemplate?.description && (
                    <div className="composer-hint">{selectedTemplate.description}</div>
                )}
            </div>

            <div className="composer-field">
                <label>Subject</label>
                <input type="text" value={fields.subject} maxLength={200} onChange={setField("subject")} />
            </div>

            <div className="composer-field">
                <label>Heading</label>
                <input type="text" value={fields.heading} maxLength={200} onChange={setField("heading")} />
            </div>

            <div className="composer-field">
                <label>Message</label>
                <textarea rows={8} value={fields.body} maxLength={5000} onChange={setField("body")} />
                <div className="composer-hint">Leave a blank line between paragraphs.</div>
            </div>

            <div className="composer-field">
                <label>Button text</label>
                <input type="text" value={fields.ctaText} maxLength={60} onChange={setField("ctaText")} />
                <div className="composer-hint">Leave empty to send the email without a button.</div>
            </div>

            <div className="composer-actions">
                <button className="manage-btn secondary" onClick={handlePreview} disabled={loadingPreview || !templateId}>
                    {loadingPreview ? "Loading..." : "Preview"}
                </button>
                <button className="manage-btn secondary" onClick={onClose} disabled={sending}>
                    Cancel
                </button>
                <button className="manage-btn" onClick={handleSend} disabled={sending || !templateId}>
                    {sending ? "Sending..." : "Send"}
                </button>
            </div>

            {previewHtml && (
                <div className="composer-preview">
                    <div className="preview-subject">Subject: <strong>{previewSubject}</strong></div>
                    {!isSingle && (
                        <div className="composer-hint">The preview uses your own name and email in place of {NAME_TOKEN} and {EMAIL_TOKEN}.</div>
                    )}
                    {/* Sandboxed: the email HTML is shown, never run. */}
                    <iframe title="Email preview" sandbox="" srcDoc={previewHtml} />
                </div>
            )}
        </div>
    );
};

export default EmailComposer;
