import { useEffect, useState } from 'react';
import { message, Popconfirm } from 'antd';
import emailCampaignService from '../../../../../services/emailCampaignService';
import { NAME_TOKEN, EMAIL_TOKEN, toTokens, fromTokens } from '../../emailPlaceholders';
import { getErrorMessage } from '../EmailComposer/EmailComposer';
import './TemplateManager.css';

const NEW = "new";

// Pages of the app the email button can open.
const BUTTON_LINKS = [
    { value: "/dashboard", label: "Dashboard" },
    { value: "/dashboard/unit-exams", label: "Unit Exams" },
    { value: "/dashboard/practice-exams", label: "Practice Exams" },
    { value: "/dashboard/package-exams", label: "Package Exams" },
    { value: "/dashboard/planner", label: "Planner" },
    { value: "/profile", label: "Profile" },
];

const EMPTY_FORM = { name: "", description: "", subject: "", heading: "", body: "", ctaText: "", ctaPath: "/dashboard" };
const TEXT_FIELDS = ["subject", "heading", "body", "ctaText"];

// Edit the saved email templates or add new ones. Text shows [Name] / [Email] instead
// of placeholders; they're stored as {{name}} / {{email}}.
const TemplateManager = ({ onClose }) => {
    const [templates, setTemplates] = useState([]);
    const [selectedId, setSelectedId] = useState("");
    const [form, setForm] = useState(EMPTY_FORM);
    const [saving, setSaving] = useState(false);

    const loadIntoForm = (template) => {
        if (!template) {
            setSelectedId(NEW);
            setForm(EMPTY_FORM);
            return;
        }
        setSelectedId(template._id);
        setForm({
            name: template.name,
            description: template.description || "",
            ctaPath: template.ctaPath || "/dashboard",
            ...Object.fromEntries(TEXT_FIELDS.map(f => [f, toTokens(template[f] || "")])),
        });
    };

    const fetchTemplates = async (selectId) => {
        try {
            const res = await emailCampaignService.getTemplates();
            const list = res.templates || [];
            setTemplates(list);
            loadIntoForm(list.find(t => t._id === selectId) || list[0]);
        } catch (error) {
            message.error(getErrorMessage(error, "Failed to load email templates"));
        }
    };

    useEffect(() => {
        fetchTemplates();
    }, []);

    const handleSelect = (e) => {
        const value = e.target.value;
        loadIntoForm(value === NEW ? null : templates.find(t => t._id === value));
    };

    const setField = (field) => (e) => setForm(prev => ({ ...prev, [field]: e.target.value }));

    const isNew = selectedId === NEW;
    const linkOptions = BUTTON_LINKS.some(l => l.value === form.ctaPath)
        ? BUTTON_LINKS
        : [...BUTTON_LINKS, { value: form.ctaPath, label: form.ctaPath }];

    const handleSave = async () => {
        if (!form.name.trim() || !form.subject.trim() || !form.body.trim()) {
            message.warning("Name, subject and message are required.");
            return;
        }

        const payload = {
            name: form.name,
            description: form.description,
            ctaPath: form.ctaPath,
            ...Object.fromEntries(TEXT_FIELDS.map(f => [f, fromTokens(form[f])])),
        };

        try {
            setSaving(true);
            const res = isNew
                ? await emailCampaignService.createTemplate(payload)
                : await emailCampaignService.updateTemplate(selectedId, payload);
            message.success(res.message);
            await fetchTemplates(res.template._id);
        } catch (error) {
            message.error(getErrorMessage(error, "Failed to save the template"));
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async () => {
        try {
            setSaving(true);
            const res = await emailCampaignService.deleteTemplate(selectedId);
            message.success(res.message);
            await fetchTemplates();
        } catch (error) {
            message.error(getErrorMessage(error, "Failed to delete the template"));
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="template-manager">
            <h2 className="heading-lg manager-title">Email Templates</h2>

            <div className="manager-picker">
                <select className="global-select" value={selectedId} onChange={handleSelect}>
                    {templates.map(t => (
                        <option key={t._id} value={t._id}>{t.name}</option>
                    ))}
                    <option value={NEW}>+ New template</option>
                </select>
                {!isNew && (
                    <button className="manage-btn secondary" onClick={() => loadIntoForm(null)}>
                        New Template
                    </button>
                )}
            </div>

            <div className="manager-note">
                Write <strong>{NAME_TOKEN}</strong> or <strong>{EMAIL_TOKEN}</strong> anywhere in the subject, heading,
                message or button text. They are replaced with each user's own name and email when the email is sent.
            </div>

            <div className="manager-field">
                <label>Template name</label>
                <input type="text" value={form.name} maxLength={80} onChange={setField("name")} placeholder="e.g. Exam season reminder" />
            </div>

            <div className="manager-field">
                <label>Description</label>
                <input type="text" value={form.description} maxLength={200} onChange={setField("description")} placeholder="When to use this template (only you see this)" />
            </div>

            <div className="manager-field">
                <label>Subject</label>
                <input type="text" value={form.subject} maxLength={200} onChange={setField("subject")} />
            </div>

            <div className="manager-field">
                <label>Heading</label>
                <input type="text" value={form.heading} maxLength={200} onChange={setField("heading")} />
            </div>

            <div className="manager-field">
                <label>Message</label>
                <textarea rows={8} value={form.body} maxLength={5000} onChange={setField("body")} />
                <div className="manager-hint">Leave a blank line between paragraphs.</div>
            </div>

            <div className="manager-row">
                <div className="manager-field">
                    <label>Button text</label>
                    <input type="text" value={form.ctaText} maxLength={60} onChange={setField("ctaText")} placeholder="Leave empty for no button" />
                </div>
                <div className="manager-field">
                    <label>Button opens</label>
                    <select className="global-select" value={form.ctaPath} onChange={setField("ctaPath")}>
                        {linkOptions.map(l => <option key={l.value} value={l.value}>{l.label}</option>)}
                    </select>
                </div>
            </div>

            <div className="manager-actions">
                {!isNew && (
                    <Popconfirm
                        title="Delete template"
                        description="This template will be removed. Emails already sent are not affected. Are you sure?"
                        okText="Yes"
                        cancelText="No"
                        okButtonProps={{ danger: true }}
                        styles={{ root: { maxWidth: 300 } }}
                        onConfirm={handleDelete}
                    >
                        <button className="manage-btn danger" disabled={saving}>Delete</button>
                    </Popconfirm>
                )}
                <button className="manage-btn secondary" onClick={onClose} disabled={saving}>Close</button>
                <button className="manage-btn" onClick={handleSave} disabled={saving}>
                    {saving ? "Saving..." : isNew ? "Create Template" : "Save Changes"}
                </button>
            </div>
        </div>
    );
};

export default TemplateManager;
