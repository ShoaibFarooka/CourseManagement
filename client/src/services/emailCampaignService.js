import axiosInstance from "./axiosInstance";

const BASE_URL = "/api/email-campaign";

const emailCampaignService = {
    getEmailUsers: async ({ page = 1, limit = 10, search = "", joined = "all", emailStatus = "all", purchase = "demo" }) => {
        try {
            const response = await axiosInstance.get(`${BASE_URL}/users`, {
                params: { page, limit, search, joined, emailStatus, purchase },
            });
            return response.data;
        } catch (error) {
            throw error;
        }
    },
    getTemplates: async () => {
        try {
            const response = await axiosInstance.get(`${BASE_URL}/templates`);
            return response.data;
        } catch (error) {
            throw error;
        }
    },
    createTemplate: async (payload) => {
        try {
            const response = await axiosInstance.post(`${BASE_URL}/templates`, payload);
            return response.data;
        } catch (error) {
            throw error;
        }
    },
    updateTemplate: async (templateId, payload) => {
        try {
            const response = await axiosInstance.put(`${BASE_URL}/templates/${templateId}`, payload);
            return response.data;
        } catch (error) {
            throw error;
        }
    },
    deleteTemplate: async (templateId) => {
        try {
            const response = await axiosInstance.delete(`${BASE_URL}/templates/${templateId}`);
            return response.data;
        } catch (error) {
            throw error;
        }
    },
    previewEmail: async (payload) => {
        try {
            const response = await axiosInstance.post(`${BASE_URL}/preview`, payload);
            return response.data;
        } catch (error) {
            throw error;
        }
    },
    sendEmail: async (payload) => {
        try {
            const response = await axiosInstance.post(`${BASE_URL}/send`, payload);
            return response.data;
        } catch (error) {
            throw error;
        }
    },
    getCampaign: async (campaignId) => {
        try {
            const response = await axiosInstance.get(`${BASE_URL}/campaigns/${campaignId}`);
            return response.data;
        } catch (error) {
            throw error;
        }
    },
};

export default emailCampaignService;
