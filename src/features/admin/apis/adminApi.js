import axiosClient from "../../../utils/axiosClient";

const normalizeUserRecord = (user = {}) => {
  const fullName =
    user.fullName ||
    user.full_name ||
    [user.firstName, user.lastName].filter(Boolean).join(" ") ||
    user.email?.split("@")[0] ||
    "";
  const nameParts = fullName.trim().split(/\s+/).filter(Boolean);
  const role = user.role || user.roles?.[0]?.name || "CUSTOMER";
  const email = user.email || user.account?.credential || "";
  const username = email || user.username || user.avatarUrl || user.email?.split("@")[0] || "";

  return {
    ...user,
    firstName: user.firstName || nameParts[0] || "",
    lastName: user.lastName || nameParts.slice(1).join(" ") || "",
    fullName,
    full_name: fullName,
    first_name: fullName,
    last_name: "",
    username,
    avatarUrl: user.avatarUrl || username || "",
    account: user.account || {
      id: user.id,
      credential: email,
      type: "EMAIL",
      is_verified: true,
    },
    phoneNumber: user.phoneNumber || user.phone || "",
    phone_number: user.phoneNumber || user.phone || "",
    roles: Array.isArray(user.roles) && user.roles.length ? user.roles : [{ name: role }],
    role,
    isVerified: user.isVerified ?? user.isActive ?? true,
  };
};

const normalizeUsersResponse = (response) => ({
  ...response,
  data: {
    ...response.data,
    data: Array.isArray(response.data?.data)
      ? response.data.data.map(normalizeUserRecord)
      : response.data?.data,
  },
});

const adminApi = {
  // OTP / auth cho admin
  getOtp: () => axiosClient.get("/gmail-management/api/v1/gmail/send-otp"),
  verifyOtp: (otp) => axiosClient.post("/gmail-management/api/v1/gmail/verify-otp", otp),

  // users
  getAllUsers: async () => normalizeUsersResponse(await axiosClient.get("/api/users")),
  deleteUser: (userId) => axiosClient.delete(`/api/users/${userId}`),

  // employees
  getAllEmployees: () => axiosClient.get("/employee-management/api/v1/employees"),
  createEmployee: (data) => axiosClient.post("/admin/api/v1/employees", data),
  updateEmployee: (employeeId, newInfor) =>
    axiosClient.put(`/admin/api/v1/employees/${employeeId}`, newInfor),

  // customers
  getAllCustomers: () => axiosClient.get("/customer-management/api/v1/customers"),
  createCustomer: (data) => axiosClient.post("/admin/api/v1/customers", data),
  updateCustomer: (customerId, newInfor) =>
    axiosClient.put(`/admin/api/v1/customers/${customerId}`, newInfor),

  // ===================================================
  // =============== ADMIN PASTRIES =====================
  // ===================================================

  // Admin: luôn gọi vào /admin/api/...
  getAdminPastries: () => axiosClient.get("/admin/api/v1/pastries"),

  createPastry: (data) => axiosClient.post("/admin/api/v1/pastries", data),

  updatePastry: (id, data) => axiosClient.put(`/admin/api/v1/pastries/${id}`, data),

  deletePastry: (id) => axiosClient.delete(`/admin/api/v1/pastries/${id}`),

  // ===================================================
  // ============ ADMIN CATEGORIES =====================
  // ===================================================

  getAdminCategories: () => axiosClient.get("/admin/api/v1/categories"),
  createCategory: (data) => axiosClient.post("/admin/api/v1/categories", data),

  // orders
  getAllOrders: () => axiosClient.get("/admin/api/v1/orders"),
  getOrderById: (orderId) => axiosClient.get(`/admin/api/v1/orders/${orderId}`),
  updateOrderStatus: (orderId, status, refundProofImageUrl) =>
    axiosClient.put(`/admin/api/v1/orders/${orderId}/status`, { trangThai: status, refundProofImageUrl }),
  updateCategory: (id, data) => axiosClient.put(`/admin/api/v1/categories/${id}`, data),

  deleteCategory: (id) => axiosClient.delete(`/admin/api/v1/categories/${id}`),
};

export default adminApi;
