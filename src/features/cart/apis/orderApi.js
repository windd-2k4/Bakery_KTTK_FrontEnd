import axiosClient from "../../../utils/axiosClient"

const orderApi = {
    create: (payload) => axiosClient.post("/api/orders", payload),
    checkout: (cart, paymentMethod = "CASH", address, bankAccountName, bankAccountNumber, bankName, userId) => {
        try {
            const items = (cart || []).map((it) => ({
                productId: it.id,
                productName: it.name,
                productPrice: Number(it.price || 0),
                quantity: Number(it.qty || 1),
            }))
            return axiosClient.post("/api/orders", {
                userId,
                items,
                totalAmount: (cart || []).reduce((s, it) => s + (Number(it.qty || 0) * Number(it.price || 0)), 0),
                paymentMethod,
                shippingAddress: { address },
                bankAccountName,
                bankAccountNumber,
                bankName,
            })
        } catch (e) {
            const data = e.response?.data;
            if (data && data.message) {
                const msg = Array.isArray(data.message) ? data.message.join('\n') : data.message;
                alert("Lỗi từ hệ thống (Backend):\n" + msg);
            } else {
                alert("Lỗi không xác định: " + e.message);
            }
            return Promise.reject(e)
        }
    },
    createVnPayTransaction: (cart, address, bankAccountName, bankAccountNumber, bankAccountId, bankName) => {
        try {
            const items = (cart || []).map((it) => ({ pastryId: it.id, qty: it.qty }))
            return axiosClient.post('/payments/vnpay/create', { items, address, paymentMethod: 'VNPAY', bankAccountName, bankAccountNumber, bankAccountId, bankName })
        } catch (e) {
            return Promise.reject(e)
        }
    },
    createPaymentSession: (payload) => axiosClient.post('/api/payments/payments/api/create-session', payload),
    listBankAccounts: () => axiosClient.get("/bank-accounts"),
    createBankAccount: (payload) => axiosClient.post("/bank-accounts", payload),
    list: () => axiosClient.get("/api/orders"),
    get: (id) => axiosClient.get(`/api/orders/${id}`),
    cancel: (id, reason) => axiosClient.post(`/api/orders/${id}/cancel`, { reason })
}

export default orderApi
