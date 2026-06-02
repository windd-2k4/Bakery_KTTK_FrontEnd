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

const normalizeOrder = (order) => {
  if (!order) return order;
  return {
    ...order,
    trangThai: order.status || order.trangThai,
    tongTien: order.totalAmount || order.tongTien,
    ngayDatHang: order.createdAt || order.ngayDatHang,
    customerName: order.shippingAddress?.recipientName || order.customerName || order.userEmail || "Khách hàng ẩn danh",
    customerAddress: order.shippingAddress?.address || order.customerAddress,
    customerPhone: order.shippingAddress?.recipientPhone || order.customerPhone,
  };
};

const normalizeUsersResponse = (response) => {
  const usersArray = Array.isArray(response.data) ? response.data : response.data?.data;
  return {
    ...response,
    data: {
      ...response.data,
      data: Array.isArray(usersArray) ? usersArray.map(normalizeUserRecord) : [],
    },
  };
};

const adminApi = {
  // OTP / auth cho admin
  getOtp: () => axiosClient.get("/gmail-management/api/v1/gmail/send-otp"),
  verifyOtp: (otp) => axiosClient.post("/gmail-management/api/v1/gmail/verify-otp", otp),

  // users
  getAllUsers: async () => normalizeUsersResponse(await axiosClient.get("/auth/admin/users")),
  deleteUser: (userId) => axiosClient.delete(`/auth/admin/users/${userId}`),

  // employees
  getAllEmployees: async () => normalizeUsersResponse(await axiosClient.get("/auth/admin/employees")),
  createEmployee: (data) => axiosClient.post("/auth/admin/employees", data),
  updateEmployee: (employeeId, newInfor) =>
    axiosClient.put(`/auth/admin/employees/${employeeId}`, newInfor),

  // customers
  getAllCustomers: async () => normalizeUsersResponse(await axiosClient.get("/auth/admin/customers")),
  createCustomer: (data) => axiosClient.post("/auth/admin/customers", data),
  updateCustomer: (customerId, newInfor) =>
    axiosClient.put(`/auth/admin/customers/${customerId}`, newInfor),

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
  getAllOrders: async () => {
    const res = await axiosClient.get("/api/orders");
    if (res.data?.data) {
      res.data.data = res.data.data.map(normalizeOrder);
    }
    return res;
  },
  getOrderById: async (orderId) => {
    const res = await axiosClient.get(`/api/orders/${orderId}`);
    if (res.data?.data) {
      res.data.data = normalizeOrder(res.data.data);
    }
    return res;
  },
  updateOrderStatus: async (orderId, status, refundProofImageUrl) => {
    const res = await axiosClient.patch(`/api/orders/${orderId}/status`, { status, refundProofImageUrl });
    if (res.data?.data) {
      res.data.data = normalizeOrder(res.data.data);
    }
    return res;
  },
  updateCategory: (id, data) => axiosClient.put(`/admin/api/v1/categories/${id}`, data),

  deleteCategory: (id) => axiosClient.delete(`/admin/api/v1/categories/${id}`),
};

export default adminApi;
