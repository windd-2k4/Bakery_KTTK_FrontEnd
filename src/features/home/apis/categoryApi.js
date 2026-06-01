import axios from "axios";

const PRODUCT_API_BASE_URL = import.meta.env.VITE_PRODUCT_API_BASE_URL || "http://localhost:3002";

const productClient = axios.create({
    baseURL: PRODUCT_API_BASE_URL,
    headers: {
        "Content-Type": "application/json",
    },
});

const categoryApi = {
    getAll: () => productClient.get("/category-management/api/v1/categories"),
};

export default categoryApi;