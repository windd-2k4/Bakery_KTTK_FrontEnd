import axiosClient from "../../../utils/axiosClient";

const AUTH_API_PATH = import.meta.env.VITE_AUTH_API_PATH || "/auth-management/api/v1/auth";
const PROFILE_CACHE_KEY = "sweetbakery_profile_cache";

const readCachedProfile = () => {
  try {
    const cached = localStorage.getItem(PROFILE_CACHE_KEY);
    return cached ? JSON.parse(cached) : {};
  } catch {
    return {};
  }
};

const saveCachedProfile = (profile) => {
  try {
    localStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage errors.
  }
};

const cacheAuthIdentity = (identity = {}, tokens = {}) => {
  const tokenPayload = decodeJwtPayload(tokens.accessToken || localStorage.getItem("access_token"));
  const email = (identity.email || tokenPayload.email || "").toLowerCase();
  const { cachedProfile } = resolveProfileCacheScope(email);
  const username = identity.username || identity.identifier || cachedProfile.username || email.split("@")[0] || "";

  saveCachedProfile(
    normalizeProfile({
      ...(cachedProfile || {}),
      ...identity,
      username,
      avatarUrl: identity.avatarUrl || username,
      email,
      credential: identity.credential || email,
      full_name: identity.full_name || identity.fullName || cachedProfile.full_name || cachedProfile.fullName || "",
      first_name: identity.first_name || identity.firstName || cachedProfile.first_name || "",
      last_name: identity.last_name || identity.lastName || cachedProfile.last_name || "",
      role: identity.role || tokenPayload.role || cachedProfile.role,
    })
  );
};

const decodeJwtPayload = (token) => {
  if (!token) return {};

  try {
    const [, payload] = token.split(".");
    if (!payload) return {};

    return JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/")));
  } catch {
    return {};
  }
};

const decodeGoogleIdentity = (token) => {
  const payload = decodeJwtPayload(token);
  const email = payload.email || "";
  const fullName = payload.name || [payload.given_name, payload.family_name].filter(Boolean).join(" ") || "";

  return {
    email,
    fullName,
    firstName: payload.given_name || "",
    lastName: payload.family_name || "",
    username: email || payload.preferred_username || "",
    credential: email,
    avatarUrl: payload.picture || "",
  };
};

const resolveProfileCacheScope = (profileEmail = "") => {
  const cachedProfile = readCachedProfile();
  const cachedEmail = (cachedProfile.email || "").toLowerCase();
  const normalizedEmail = (profileEmail || "").toLowerCase();

  return {
    cachedProfile: cachedEmail && normalizedEmail && cachedEmail === normalizedEmail ? cachedProfile : {},
    cachedEmail,
    normalizedEmail,
  };
};

const normalizeProfile = (profile = {}) => {
  const accessToken = localStorage.getItem("access_token");
  const tokenPayload = decodeJwtPayload(accessToken);
  const email = profile.email || profile.credential || tokenPayload.email || "";
  const fullNameFromProfile = profile.fullName || profile.full_name || "";
  const { cachedProfile } = resolveProfileCacheScope(email);
  const mergedName =
    fullNameFromProfile ||
    cachedProfile.fullName ||
    [profile.firstName, profile.lastName].filter(Boolean).join(" ") ||
    email.split("@")[0] ||
    "";
  const nameParts = mergedName.trim().split(/\s+/).filter(Boolean);
  const firstName = profile.firstName || cachedProfile.firstName || nameParts[0] || "";
  const lastName =
    profile.lastName ||
    cachedProfile.lastName ||
    nameParts.slice(1).join(" ") ||
    "";
  const role = profile.role || tokenPayload.role || cachedProfile.role || "CUSTOMER";
  const phoneNumber = profile.phoneNumber || profile.phone_number || profile.phone || cachedProfile.phoneNumber || "";
  const address = profile.address || cachedProfile.address || "";
  const userId = profile.userId || profile.id || tokenPayload.sub || cachedProfile.userId || "";
  const username = profile.username || profile.account?.credential || email || profile.avatarUrl || cachedProfile.username || "";
  const fullName = mergedName || [firstName, lastName].filter(Boolean).join(" ") || email.split("@")[0] || "";
  const account = {
    id: profile.account?.id || userId,
    credential: profile.account?.credential || email,
    type: profile.account?.type || "EMAIL",
    is_verified: profile.account?.is_verified ?? profile.account?.isVerified ?? profile.isVerified ?? true,
  };

  return {
    id: userId,
    userId,
    firstName,
    lastName,
    first_name: fullName,
    last_name: "",
    fullName,
    full_name: fullName,
    username,
    avatarUrl: profile.avatarUrl || cachedProfile.avatarUrl || profile.username || cachedProfile.username || "",
    account,
    email,
    phone: phoneNumber,
    phoneNumber,
    phone_number: phoneNumber,
    address: profile.address || cachedProfile.address || "",
    role,
    roles: Array.isArray(profile.roles) && profile.roles.length ? profile.roles : [{ name: role }],
    isVerified: profile.isVerified ?? cachedProfile.isVerified ?? true,
    isActive: profile.isActive ?? cachedProfile.isActive ?? true,
  };
};

const normalizeResponse = (response, transform) => {
  const responseBody = response?.data || {};
  const data = responseBody?.data ?? responseBody;
  const normalizedData = transform ? transform(data, responseBody) : data;

  return {
    ...response,
    data: {
      ...responseBody,
      data: normalizedData,
    },
  };
};

const mapRegisterPayload = (data = {}) => ({
  email: data.email,
  password: data.password,
  username: data.username || null,
  firstName: data.firstName || "",
  lastName: data.lastName || "",
  fullName: data.fullName || [data.firstName, data.lastName].filter(Boolean).join(" "),
  phone: data.phone || data.phoneNumber || null,
  role: data.role || "CUSTOMER",
});

const mapLoginPayload = (data = {}) => ({
  identifier: data.identifier || data.email || data.username,
  password: data.password,
});

const mapProfileUpdatePayload = (data = {}) => ({
  firstName: data.firstName || "",
  lastName: data.lastName || "",
  fullName: data.fullName || [data.firstName, data.lastName].filter(Boolean).join(" "),
  email: data.email || "",
  phoneNumber: data.phoneNumber || data.phone || "",
  address: data.address || "",
});

const authApi = {
  login: async (data) => {
    const response = await axiosClient.post(`${AUTH_API_PATH}/log-in`, mapLoginPayload(data));
    cacheAuthIdentity({ identifier: data.identifier || data.email || data.username, email: data.email || data.identifier || data.username }, response.data?.data || {});
    return response;
  },
  register: async (data) => {
    const response = await axiosClient.post(`${AUTH_API_PATH}/register`, mapRegisterPayload(data));
    cacheAuthIdentity(
      {
        username: data.email || data.username,
        email: data.email,
        credential: data.email,
        firstName: data.firstName || "",
        lastName: data.lastName || "",
        fullName: data.fullName || [data.firstName, data.lastName].filter(Boolean).join(" "),
        full_name: data.fullName || [data.firstName, data.lastName].filter(Boolean).join(" "),
        account: {
          credential: data.email,
          type: "EMAIL",
          is_verified: true,
        },
      },
      response.data?.data || {}
    );
    return response;
  },
  refresh: (refreshToken) =>
    axiosClient.post(`${AUTH_API_PATH}/refresh`, {
      refreshToken,
    }),
  loginWithGoogleCode: async (code) => {
    const response = await axiosClient.post(`${AUTH_API_PATH}/google`, { code });
    cacheAuthIdentity(decodeGoogleIdentity(code), response.data?.data || {});
    return response;
  },
  loginWithGoogleToken: async (token) => {
    const response = await axiosClient.post(`${AUTH_API_PATH}/google`, { token });
    cacheAuthIdentity(decodeGoogleIdentity(token), response.data?.data || {});
    return response;
  },
  getInformation: async () => {
    const response = await axiosClient.get("/auth/profile");

    return normalizeResponse(response, (profile) => {
      const normalizedProfile = normalizeProfile(profile);
      saveCachedProfile(normalizedProfile);
      return normalizedProfile;
    });
  },
  updateInformation: async (data) => {
    const currentProfile = normalizeProfile(readCachedProfile());
    const updatedProfile = normalizeProfile({
      ...currentProfile,
      ...mapProfileUpdatePayload(data),
    });

    saveCachedProfile(updatedProfile);

    return {
      status: 200,
      data: {
        code: 200,
        message: "Profile updated locally",
        data: updatedProfile,
      },
    };
  },
  updateCustomerInformation: async (data, userId) =>
    authApi.updateInformation({
      ...data,
      id: userId,
      userId,
    }),
  getOtpToResetPassword: (email) =>
    axiosClient.post("/gmail-management/api/v1/gmail/otp-forget-password", email),
  verifyOTpToResetPassword: (data) =>
    axiosClient.post("/gmail-management/api/v1/gmail/verify-otp-forget-password", data),
  forgetPassword: (data) => axiosClient.post(`${AUTH_API_PATH}/forget-password`, data),
};

export default authApi;
