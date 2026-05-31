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

const userApi = {
  findAllUser: async () => normalizeUsersResponse(await axiosClient.get("/api/users")),
};

export default userApi;