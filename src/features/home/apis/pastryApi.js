// src/features/home/api/pastryApi.js
import axios from "axios";

const PRODUCT_API_BASE_URL = import.meta.env.VITE_PRODUCT_API_BASE_URL || "http://localhost:3002";

const productClient = axios.create({
    baseURL: PRODUCT_API_BASE_URL,
    headers: {
        "Content-Type": "application/json",
    },
});

const pastryApi = {
    findAllTask: () => productClient.get("/pastry-management/api/v1/pastries"),
    findByCategory: (categoryId) =>
        productClient.get("/pastry-management/api/v1/pastries", {
            params: { category: categoryId }
        }),
    getById: (id) => productClient.get(`/pastry-management/api/v1/pastries/${id}`),
    search: (keyword) =>
        productClient.get("/pastry-management/api/v1/pastries/search", {
            params: { keyword },
        }),
};

export default pastryApi;