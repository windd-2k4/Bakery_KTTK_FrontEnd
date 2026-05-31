"use client";

import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import authApi from "../apis/authApi";
import cartApi from "../../cart/apis/cartApi";
import logoImg from "../../../assets/logo/logo.jpg";

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;

const UserIcon = ({ className }) => (
  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.501 20.118a7.5 7.5 0 0 1 14.998 0A17.933 17.933 0 0 1 12 21.75c-2.676 0-5.216-.584-7.499-1.632Z" />
  </svg>
);

const LockIcon = ({ className }) => (
  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 1 0-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 0 0 2.25-2.25v-6.75a2.25 2.25 0 0 0-2.25-2.25H6.75a2.25 2.25 0 0 0-2.25 2.25v6.75a2.25 2.25 0 0 0 2.25 2.25Z" />
  </svg>
);

const EyeIcon = ({ className }) => (
  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 0 1 0-.639C3.423 7.51 7.36 4.5 12 4.5c4.64 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.64 0-8.573-3.007-9.963-7.178Z" />
    <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
  </svg>
);

const EyeSlashIcon = ({ className }) => (
  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M3.98 8.223A10.477 10.477 0 0 0 1.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.451 10.451 0 0 1 12 4.5c4.756 0 8.773 3.162 10.065 7.498a10.522 10.522 0 0 1-4.293 5.774M6.228 6.228 3 3m3.228 3.228 3.65 3.65m7.894 7.894L21 21m-3.228-3.228-3.65-3.65m0 0a3 3 0 1 0-4.243-4.243m4.242 4.242L9.88 9.88" />
  </svg>
);

export default function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const googleInitializedRef = useRef(false);
  const googleButtonRef = useRef(null);

  const mergeCartAfterLogin = async () => {
    try {
      let serverItems = [];

      try {
        const cartRes = await cartApi.get();
        serverItems = cartRes?.data?.items || [];
      } catch (cartError) {
        console.warn("Could not fetch server cart after login", cartError);
      }

      const serverMapped = (serverItems || []).map((item) => ({
        id: item.pastryId,
        name: item.name,
        price: item.price || 0,
        qty: item.qty || 0,
        size: item.size || "",
        image: item.imageUrl || "/placeholder.png",
      }));

      let localItems = [];
      try {
        const parsed = JSON.parse(localStorage.getItem("cart") || "[]");
        localItems = Array.isArray(parsed) ? parsed : [];
      } catch {
        localItems = [];
      }

      const keyOf = (item) => `${item.id}::${item.size || ""}`;
      const map = new Map();

      serverMapped.forEach((item) => map.set(keyOf(item), { ...item }));
      localItems.forEach((item) => {
        const safe = {
          id: item.id,
          name: item.name,
          price: item.price || 0,
          qty: Number(item.qty) || 0,
          size: item.size || "",
          image: item.image || "/placeholder.png",
        };
        const key = keyOf(safe);
        if (map.has(key)) {
          const existing = map.get(key);
          existing.qty = (Number(existing.qty) || 0) + (Number(safe.qty) || 0);
          map.set(key, existing);
        } else {
          map.set(key, safe);
        }
      });

      const merged = Array.from(map.values());
      localStorage.setItem("cart", JSON.stringify(merged));
      window.dispatchEvent(new CustomEvent("cart_update"));

      try {
        await cartApi.sync(merged, true);
      } catch (syncError) {
        console.warn("Failed to sync merged cart to server", syncError);
      }
    } catch (mergeError) {
      console.warn("Cart merge failed after login", mergeError);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const res = await authApi.login({ email, password });
      localStorage.setItem("access_token", res.data.data.accessToken);
      localStorage.setItem("refresh_token", res.data.data.refreshToken);

      await mergeCartAfterLogin();
      window.location.href = "/pastries";
    } catch (err) {
      console.error(err);
      setError("Sai tài khoản hoặc mật khẩu");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID || googleInitializedRef.current) {
      return;
    }

    let cancelled = false;

    const renderGoogleButton = () => {
      if (cancelled) {
        return true;
      }

      const googleAccounts = window.google?.accounts?.id;
      if (!googleAccounts || !googleButtonRef.current) {
        return false;
      }

      googleAccounts.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: async (response) => {
          const credential = response?.credential;
          if (!credential) {
            setError("Đăng nhập Google thất bại. Vui lòng thử lại.");
            return;
          }

          setLoading(true);
          setError("");

          try {
            const res = await authApi.loginWithGoogleToken(credential);
            const data = res.data;

            if (data?.data?.accessToken) {
              localStorage.setItem("access_token", data.data.accessToken);
            }
            if (data?.data?.refreshToken) {
              localStorage.setItem("refresh_token", data.data.refreshToken);
            }

            window.location.href = "/pastries";
          } catch (err) {
            console.error(err);
            setError("Đăng nhập Google thất bại. Vui lòng thử lại.");
          } finally {
            setLoading(false);
          }
        },
      });

      googleButtonRef.current.innerHTML = "";
      googleAccounts.renderButton(googleButtonRef.current, {
        theme: "outline",
        size: "large",
        type: "standard",
        shape: "rectangular",
        text: "signin_with",
        width: 320,
      });

      googleInitializedRef.current = true;
      return true;
    };

    if (renderGoogleButton()) {
      return undefined;
    }

    const timer = window.setInterval(() => {
      if (renderGoogleButton()) {
        window.clearInterval(timer);
      }
    }, 250);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  return (
    <div className="w-full max-w-md">
      <div className="relative overflow-hidden rounded-3xl bg-white shadow-xl shadow-amber-900/10">
        <div className="relative bg-gradient-to-br from-amber-600 via-amber-700 to-amber-800 px-8 py-10 text-center">
          <div className="absolute -left-10 -top-10 h-32 w-32 rounded-full bg-amber-500/20"></div>
          <div className="absolute -right-6 -bottom-6 h-24 w-24 rounded-full bg-amber-900/20"></div>
          <div className="relative mx-auto mb-4 h-20 w-20 overflow-hidden rounded-full border-4 border-white/30 shadow-lg">
            <img src={logoImg || "/placeholder.svg"} alt="Sweet Bakery Logo" className="h-full w-full object-cover" />
          </div>
          <h2 className="relative text-2xl font-bold text-white">Chào mừng trở lại!</h2>
          <p className="relative mt-1 text-sm text-amber-100/80">Đăng nhập để tiếp tục mua sắm</p>
        </div>

        <form onSubmit={handleSubmit} className="px-8 py-8">
          <div className="mb-5">
            <label className="mb-2 block text-sm font-semibold text-stone-700">Email</label>
            <div className="relative">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4">
                <UserIcon className="h-5 w-5 text-stone-400" />
              </div>
              <input
                type="email"
                placeholder="Nhập email của bạn"
                className="w-full rounded-xl border border-stone-200 bg-stone-50/50 py-3 pl-12 pr-4 text-sm text-stone-700 placeholder-stone-400 transition-all duration-200 focus:border-amber-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
              />
            </div>
          </div>

          <div className="mb-6">
            <label className="mb-2 block text-sm font-semibold text-stone-700">Mật khẩu</label>
            <div className="relative">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4">
                <LockIcon className="h-5 w-5 text-stone-400" />
              </div>
              <input
                type={showPassword ? "text" : "password"}
                placeholder="Nhập mật khẩu"
                className="w-full rounded-xl border border-stone-200 bg-stone-50/50 py-3 pl-12 pr-12 text-sm text-stone-700 placeholder-stone-400 transition-all duration-200 focus:border-amber-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 flex items-center pr-4 text-stone-400 hover:text-stone-600"
              >
                {showPassword ? <EyeSlashIcon className="h-5 w-5" /> : <EyeIcon className="h-5 w-5" />}
              </button>
            </div>
          </div>

          <div className="mb-6 flex items-center justify-between text-sm">
            <Link to="/forgot-password" className="font-medium text-amber-700 hover:text-amber-800 hover:underline">
              Quên mật khẩu?
            </Link>
          </div>

          {error && (
            <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600">
              <span className="font-medium">Lỗi:</span> {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="group relative w-full overflow-hidden rounded-xl bg-gradient-to-r from-amber-600 to-amber-700 py-3.5 font-bold text-white shadow-lg shadow-amber-600/30 transition-all duration-300 hover:from-amber-700 hover:to-amber-800 hover:shadow-xl hover:shadow-amber-700/30 disabled:cursor-not-allowed disabled:opacity-70"
          >
            <span className={`flex items-center justify-center gap-2 transition-all ${loading ? "opacity-0" : "opacity-100"}`}>
              Đăng nhập
            </span>
            {loading && (
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent"></div>
              </div>
            )}
          </button>

          <div className="my-6 flex items-center gap-4">
            <div className="h-px flex-1 bg-stone-200"></div>
            <span className="text-xs font-medium text-stone-400">HOẶC</span>
            <div className="h-px flex-1 bg-stone-200"></div>
          </div>

          <div className="flex gap-3">
            <div ref={googleButtonRef} className="w-full flex justify-center overflow-hidden rounded-xl border border-stone-200 bg-white py-2.5"></div>
          </div>

          <p className="mt-6 text-center text-sm text-stone-600">
            Chưa có tài khoản? <Link to="/register" className="font-bold text-amber-700 hover:text-amber-800 hover:underline">Đăng ký ngay</Link>
          </p>
        </form>
      </div>

      <div className="mt-6 text-center">
        <Link to="/" className="inline-flex items-center gap-1 text-sm text-stone-500 hover:text-amber-700">
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="h-4 w-4">
            <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18" />
          </svg>
          Quay về trang chủ
        </Link>
      </div>
    </div>
  );
}
