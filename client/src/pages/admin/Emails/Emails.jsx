import { useEffect, useRef, useState } from 'react';
import { useDispatch } from 'react-redux';
import { message } from 'antd';
import { IoIosSend } from 'react-icons/io';
import CustomModal from '../../../components/CustomModal/CustomModal';
import EmailComposer from './components/EmailComposer/EmailComposer';
import TemplateManager from './components/TemplateManager/TemplateManager';
import emailCampaignService from '../../../services/emailCampaignService';
import { ShowLoading, HideLoading } from '../../../redux/loaderSlice';
import './Emails.css';

const PAGE_LIMIT = 10;
const CAMPAIGN_POLL_MS = 5000;

const JOINED_OPTIONS = [
    { value: "all", label: "Joined: All time" },
    { value: "10", label: "Joined: Last 10 days" },
    { value: "15", label: "Joined: Last 15 days" },
    { value: "30", label: "Joined: Last 1 month" },
];

const EMAIL_STATUS_OPTIONS = [
    { value: "all", label: "Email: All" },
    { value: "never", label: "Not emailed yet" },
    { value: "recent", label: "Emailed in last 10 days" },
    { value: "sent-10", label: "Emailed 10+ days ago" },
    { value: "sent-15", label: "Emailed 15+ days ago" },
    { value: "sent-30", label: "Emailed 1+ month ago" },
];

const PURCHASE_OPTIONS = [
    { value: "demo", label: "Not purchased (demo)" },
    { value: "purchased", label: "Purchased a course" },
    { value: "active", label: "Purchase: Active" },
    { value: "expired", label: "Purchase: Expired" },
    { value: "cancelled", label: "Purchase: Cancelled" },
    { value: "all", label: "Purchase: All users" },
];

const STATUS_LABELS = { demo: "Demo", active: "Active", expired: "Expired", cancelled: "Cancelled" };

const formatDate = (date) =>
    new Date(date).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

const daysAgoLabel = (days) => (days === 0 ? "Today" : days === 1 ? "1 day ago" : `${days} days ago`);

const Emails = () => {
    const dispatch = useDispatch();

    const [users, setUsers] = useState([]);
    const [currentPage, setCurrentPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [totalCount, setTotalCount] = useState(0);

    const [joined, setJoined] = useState("all");
    const [emailStatus, setEmailStatus] = useState("all");
    const [purchase, setPurchase] = useState("demo");
    const [search, setSearch] = useState("");
    const [searchInput, setSearchInput] = useState("");

    // Select all = every user matching the filters (all pages), minus excluded ones.
    // Otherwise only the ticked users, kept while moving between pages.
    const [selectAll, setSelectAll] = useState(false);
    const [selectedIds, setSelectedIds] = useState(new Set());
    const [excludedIds, setExcludedIds] = useState(new Set());

    // Composer target: { mode: "single", user } or { mode: "bulk" }.
    const [composerTarget, setComposerTarget] = useState(null);
    const [isTemplateManagerOpen, setIsTemplateManagerOpen] = useState(false);
    const [campaign, setCampaign] = useState(null);
    const pollRef = useRef(null);

    const fetchUsers = async (page = currentPage) => {
        try {
            dispatch(ShowLoading());
            const res = await emailCampaignService.getEmailUsers({
                page,
                limit: PAGE_LIMIT,
                search,
                joined,
                emailStatus,
                purchase,
            });
            setUsers(res.users || []);
            setCurrentPage(res.currentPage || 1);
            setTotalPages(res.totalPages || 1);
            setTotalCount(res.totalCount || 0);
        } catch (error) {
            message.error(error?.response?.data?.error || "Something went wrong!");
        } finally {
            dispatch(HideLoading());
        }
    };

    useEffect(() => {
        fetchUsers(currentPage);
    }, [currentPage, search, joined, emailStatus, purchase]);

    useEffect(() => {
        const timer = setTimeout(() => {
            if (searchInput !== search) {
                setSearch(searchInput);
                resetSelection();
                setCurrentPage(1);
            }
        }, 500);
        return () => clearTimeout(timer);
    }, [searchInput]);

    useEffect(() => () => clearInterval(pollRef.current), []);

    const resetSelection = () => {
        setSelectAll(false);
        setSelectedIds(new Set());
        setExcludedIds(new Set());
    };

    // Select all is tied to the filters, so changing a filter clears the selection.
    const handleFilterChange = (setter) => (e) => {
        setter(e.target.value);
        resetSelection();
        setCurrentPage(1);
    };

    const selectedCount = selectAll ? Math.max(0, totalCount - excludedIds.size) : selectedIds.size;
    const isChecked = (id) => (selectAll ? !excludedIds.has(id) : selectedIds.has(id));

    const toggleUser = (id) => {
        const update = (setter) => setter(prev => {
            const next = new Set(prev);
            next.has(id) ? next.delete(id) : next.add(id);
            return next;
        });
        update(selectAll ? setExcludedIds : setSelectedIds);
    };

    const toggleSelectAll = () => {
        if (selectAll && excludedIds.size === 0) {
            resetSelection();
            return;
        }
        setSelectAll(true);
        setSelectedIds(new Set());
        setExcludedIds(new Set());
    };

    const pollCampaign = (campaignId) => {
        clearInterval(pollRef.current);

        const check = async () => {
            try {
                const res = await emailCampaignService.getCampaign(campaignId);
                setCampaign(res.campaign);
                if (res.campaign.status === "completed") {
                    clearInterval(pollRef.current);
                    fetchUsers(currentPage);
                }
            } catch {
                clearInterval(pollRef.current);
            }
        };

        check();
        pollRef.current = setInterval(check, CAMPAIGN_POLL_MS);
    };

    const buildSelection = () => {
        if (composerTarget?.mode === "single") {
            return { mode: "selected", userIds: [composerTarget.user._id] };
        }
        if (selectAll) {
            return {
                mode: "filter",
                filters: { search, joined, emailStatus, purchase },
                excludeIds: [...excludedIds],
            };
        }
        return { mode: "selected", userIds: [...selectedIds] };
    };

    // Called by the composer; errors are shown there.
    const handleSend = async (content) => {
        const res = await emailCampaignService.sendEmail({ ...content, selection: buildSelection() });

        message.success(
            res.skipped
                ? `${res.message} ${res.skipped} user(s) skipped because an email is already waiting for them.`
                : res.message
        );

        setComposerTarget(null);
        if (composerTarget?.mode === "bulk") resetSelection();
        fetchUsers(currentPage);
        pollCampaign(res.campaignId);
    };

    const recipientLabel =
        composerTarget?.mode === "single"
            ? `${composerTarget.user.name} (${composerTarget.user.email})`
            : `${selectedCount} selected user${selectedCount === 1 ? "" : "s"}`;

    return (
        <div className="emails-page">
            <h1 className="heading-lg emails-title">Emails</h1>
            <p className="emails-subtitle">
                Email your users: demo users who haven't purchased yet, users who have, or both. Emails are queued and sent in small batches to protect deliverability.
            </p>

            {campaign && (
                <div className={`campaign-banner ${campaign.status === "completed" ? "done" : ""}`}>
                    <span>
                        {campaign.status === "completed" ? "Finished sending" : "Sending"} "{campaign.templateName}":{" "}
                        <strong>{campaign.sentCount}/{campaign.totalRecipients}</strong> sent
                        {campaign.failedCount > 0 && <>, <strong className="failed">{campaign.failedCount} failed</strong></>}
                        {campaign.status !== "completed" && <> · {campaign.pendingCount} waiting</>}
                    </span>
                    {campaign.status === "completed" && (
                        <button className="banner-close" onClick={() => setCampaign(null)} aria-label="Dismiss">×</button>
                    )}
                </div>
            )}

            <div className="emails-filters">
                <select className="global-select" value={joined} onChange={handleFilterChange(setJoined)}>
                    {JOINED_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
                <select className="global-select" value={purchase} onChange={handleFilterChange(setPurchase)}>
                    {PURCHASE_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
                <select className="global-select" value={emailStatus} onChange={handleFilterChange(setEmailStatus)}>
                    {EMAIL_STATUS_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
            </div>

            <div className="emails-search">
                <input
                    type="text"
                    placeholder="Search by name or email"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                />
            </div>

            <div className="emails-toolbar">
                <label className="select-all">
                    <input
                        type="checkbox"
                        checked={selectAll && excludedIds.size === 0 && totalCount > 0}
                        disabled={totalCount === 0}
                        onChange={toggleSelectAll}
                    />
                    Select all {totalCount} matching user{totalCount === 1 ? "" : "s"}
                </label>
                <span className="selected-count">{selectedCount} selected</span>
                <div className="toolbar-actions">
                    <button className="manage-btn" onClick={() => setIsTemplateManagerOpen(true)}>
                        Edit Templates
                    </button>
                    <button
                        className="manage-btn"
                        disabled={selectedCount === 0}
                        onClick={() => setComposerTarget({ mode: "bulk" })}
                    >
                        Send Email
                    </button>
                </div>
            </div>

            <div className="table-container">
                <table className="table emails-table">
                    <thead>
                        <tr>
                            <th className="col-check" />
                            <th>#</th>
                            <th>Name</th>
                            <th>Email</th>
                            <th>Status</th>
                            <th>Joined</th>
                            <th>Last emailed</th>
                            <th>Sent</th>
                            <th className="col-action">Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        {users.length === 0 ? (
                            <tr>
                                <td colSpan="9" className="no-users">No users found</td>
                            </tr>
                        ) : (
                            users.map((user, index) => (
                                <tr key={user._id}>
                                    <td className="col-check">
                                        <input
                                            type="checkbox"
                                            checked={isChecked(user._id)}
                                            onChange={() => toggleUser(user._id)}
                                            aria-label={`Select ${user.name}`}
                                        />
                                    </td>
                                    <td>{(currentPage - 1) * PAGE_LIMIT + index + 1}</td>
                                    <td>{user.name}</td>
                                    <td className="col-email">{user.email}</td>
                                    <td>
                                        <span className={`purchase-badge ${user.paymentStatus}`}>
                                            {STATUS_LABELS[user.paymentStatus] || "Demo"}
                                        </span>
                                    </td>
                                    <td>
                                        <div>{formatDate(user.createdAt)}</div>
                                        <div className="cell-hint">{daysAgoLabel(user.joinedDaysAgo)}</div>
                                    </td>
                                    <td>
                                        {user.lastEmailedAt ? (
                                            <>
                                                <div>{daysAgoLabel(user.lastEmailedDaysAgo)}</div>
                                                <div className="cell-hint">{user.lastTemplateName}</div>
                                            </>
                                        ) : (
                                            <span className="cell-hint">Never</span>
                                        )}
                                        {user.hasPendingEmail && <span className="queued-badge">Queued</span>}
                                    </td>
                                    <td>{user.emailsSent}</td>
                                    <td className="col-action">
                                        <button
                                            className="send-icon-btn"
                                            disabled={user.hasPendingEmail}
                                            title={user.hasPendingEmail ? "An email is already waiting to be sent" : "Send an email to this user"}
                                            aria-label={`Send an email to ${user.name}`}
                                            onClick={() => setComposerTarget({ mode: "single", user })}
                                        >
                                            <IoIosSend />
                                        </button>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            {totalPages > 1 && (
                <div className="pagination-controls">
                    <button
                        className="btn"
                        onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                        disabled={currentPage === 1}
                    >
                        Previous
                    </button>

                    {Array.from({ length: totalPages }, (_, i) => i + 1)
                        .filter(page =>
                            page === 1 ||
                            page === totalPages ||
                            Math.abs(currentPage - page) <= 2
                        )
                        .reduce((acc, page, idx, arr) => {
                            if (idx > 0 && page - arr[idx - 1] > 1) {
                                acc.push("ellipsis");
                            }
                            acc.push(page);
                            return acc;
                        }, [])
                        .map((item, idx) =>
                            item === "ellipsis" ? (
                                <span key={`ellipsis-${idx}`} className="ellipsis">...</span>
                            ) : (
                                <button
                                    key={item}
                                    className={`manage-btn page-btn ${currentPage === item ? "active" : ""}`}
                                    onClick={() => setCurrentPage(item)}
                                >
                                    {item}
                                </button>
                            )
                        )}

                    <button
                        className="btn"
                        onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                        disabled={currentPage === totalPages}
                    >
                        Next
                    </button>
                </div>
            )}

            <CustomModal
                isOpen={!!composerTarget}
                onRequestClose={() => setComposerTarget(null)}
                contentLabel="Send Email"
            >
                <EmailComposer
                    recipient={composerTarget?.mode === "single" ? composerTarget.user : null}
                    recipientLabel={recipientLabel}
                    onSend={handleSend}
                    onClose={() => setComposerTarget(null)}
                />
            </CustomModal>

            <CustomModal
                isOpen={isTemplateManagerOpen}
                onRequestClose={() => setIsTemplateManagerOpen(false)}
                contentLabel="Email Templates"
            >
                <TemplateManager onClose={() => setIsTemplateManagerOpen(false)} />
            </CustomModal>
        </div>
    );
};

export default Emails;
