import { useEffect, useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"
import orderApi from "../cart/apis/orderApi"
import authApi from "../auth/apis/authApi"

function formatPrice(v) {
    if (v == null) return ""
    return Number(v).toLocaleString("vi-VN") + "₫"
}

const PAYMENT_METHODS = [
    { id: "CASH", label: "Tiền mặt", description: "Thanh toán khi nhận bánh" },
    { id: "VNPAY", label: "VNPay", description: "Thanh toán qua ví/QR VNPay" },
    { id: "STRIPE", label: "Thẻ Quốc Tế", description: "Visa / Mastercard / Amex" },
    { id: "SEPAY", label: "Chuyển khoản QR", description: "Quét mã QR để thanh toán" },
]

function getPaymentMethodLabel(method) {
    return PAYMENT_METHODS.find((item) => item.id === method)?.label || method
}

function isOnlinePayment(method) {
    return method && method.toUpperCase() !== "CASH"
}

export default function CheckoutPage() {
    const navigate = useNavigate()
    const [items, setItems] = useState([])
    const [paymentMethod, setPaymentMethod] = useState("CASH")
    const [loading, setLoading] = useState(false)
    const [user, setUser] = useState(null)
    const [showConfirmModal, setShowConfirmModal] = useState(false)
    const [confirmLoading, setConfirmLoading] = useState(false)
    const [recipientName, setRecipientName] = useState("")
    const [recipientPhone, setRecipientPhone] = useState("")
    const [orderNote, setOrderNote] = useState("")
    const [deliveryAddress, setDeliveryAddress] = useState("")
    const [refundBankEnabled, setRefundBankEnabled] = useState(false)
    const [bankAccountName, setBankAccountName] = useState("")
    const [bankAccountNumber, setBankAccountNumber] = useState("")
    const [bankName, setBankName] = useState("")
    const [paymentPreview, setPaymentPreview] = useState(null)
    const [showPaymentModal, setShowPaymentModal] = useState(false)

    useEffect(() => {
        try {
            const json = localStorage.getItem("cart") || "[]"
            const arr = JSON.parse(json)
            setItems(Array.isArray(arr) ? arr : [])
        } catch (e) {
            setItems([])
        }

        const token = localStorage.getItem("access_token")
        if (token) {
            authApi.getInformation()
                .then((res) => {
                    const u = res.data?.data || null
                    setUser(u)
                    setRecipientName(u?.fullName || u?.name || "")
                    setRecipientPhone(u?.phone || u?.phoneNumber || "")
                    setDeliveryAddress(u?.address || u?.deliveryAddress || "")
                })
                .catch((err) => console.warn("Failed to fetch user info for checkout", err))
        }
    }, [])

    const total = useMemo(() => items.reduce((sum, item) => sum + Number(item.qty || 0) * Number(item.price || 0), 0), [items])

    const addressLabel = deliveryAddress?.trim() ? deliveryAddress : "Nhập địa chỉ nhận bánh"

    const openPaymentUrl = (paymentUrl) => {
        if (!paymentUrl) return
        window.location.href = paymentUrl
    }

    const handleSubmitOrder = async () => {
        const token = localStorage.getItem("access_token")
        if (!token) {
            window.location.href = "/login"
            return
        }

        if (!recipientName.trim() || !recipientPhone.trim()) {
            alert("Vui lòng nhập tên người nhận và số điện thoại")
            return
        }

        const payload = {
            userId: user?.id,
            items: items.map((it) => ({
                productId: String(it.id),
                productName: String(it.name),
                productPrice: Number(it.price || 0),
                quantity: Number(it.qty || 1),
            })),
            totalAmount: total,
            paymentMethod,
            note: orderNote.trim() || undefined,
            shippingAddress: {
                recipientName: recipientName.trim(),
                recipientPhone: recipientPhone.trim(),
                address: deliveryAddress.trim() || null,
            },
        }

        if (refundBankEnabled) {
            payload.bankAccountName = bankAccountName.trim() || undefined
            payload.bankAccountNumber = bankAccountNumber.trim() || undefined
            payload.bankName = bankName.trim() || undefined
        }

        if (loading) return
        
        setLoading(true)
        try {
            const res = await orderApi.create(payload)
            const orderId = res.data?.data?.orderId || res.data?.data?.id || res.data?.orderId || res.data?.id

            if (!orderId) {
                throw new Error("Missing orderId in create order response")
            }

            localStorage.setItem("cart", JSON.stringify([]))
            window.dispatchEvent(new CustomEvent("cart_update"))

            if (paymentMethod === "CASH") {
                navigate("/orders/" + orderId, { replace: true })
                return
            }

            const paymentPayload = {
                orderId,
                method: paymentMethod
            }

            const paymentRes = await orderApi.createPaymentSession(paymentPayload)
            const paymentUrl = paymentRes.data?.data?.paymentUrl || paymentRes.data?.paymentUrl
            const qrPayload = paymentRes.data?.data?.qrPayload || paymentRes.data?.qrPayload
            const qrCode = paymentRes.data?.data?.qrCode || paymentRes.data?.qrCode || qrPayload?.qrImageUrl || (paymentMethod === 'SEPAY' ? paymentUrl : null)
            const paymentCode = paymentRes.data?.data?.paymentCode || paymentRes.data?.paymentCode

            setPaymentPreview({ orderId, paymentMethod, paymentUrl, qrCode, paymentCode })

            if (paymentMethod === 'SEPAY') {
                setShowPaymentModal(true)
                return
            }

            if (paymentUrl) {
                openPaymentUrl(paymentUrl)
                return
            }

            if (qrCode) {
                setShowPaymentModal(true)
                return
            }

            navigate("/orders/" + orderId, { replace: true })
        } catch (e) {
            console.error("Create order failed:", e)
            const backendMsg = e.response?.data?.message;
            if (backendMsg) {
                alert("Thanh toán thất bại: " + (Array.isArray(backendMsg) ? backendMsg.join(', ') : backendMsg));
            } else {
                alert("Thanh toán thất bại, vui lòng thử lại sau.");
            }
        } finally {
            setLoading(false)
            setConfirmLoading(false)
            setShowConfirmModal(false)
        }
    }

    const closePaymentModal = () => {
        setShowPaymentModal(false)
        if (paymentPreview?.orderId) {
            navigate(`/orders/${paymentPreview.orderId}`, { replace: true })
        }
    }

    const goToPaymentUrl = () => {
        if (paymentPreview?.paymentUrl) {
            openPaymentUrl(paymentPreview.paymentUrl)
        }
    }

    useEffect(() => {
        let intervalId;
        if (showPaymentModal && paymentPreview?.orderId && paymentPreview?.paymentMethod === 'SEPAY') {
            intervalId = setInterval(async () => {
                try {
                    const res = await orderApi.get(paymentPreview.orderId);
                    if (res.data?.data?.status === 'PAID') {
                        clearInterval(intervalId);
                        navigate(`/orders/${paymentPreview.orderId}`, { replace: true });
                    }
                } catch (e) {
                    console.error("Polling order status failed:", e);
                }
            }, 3000);
        }
        return () => {
            if (intervalId) clearInterval(intervalId);
        };
    }, [showPaymentModal, paymentPreview, navigate]);

    if (!items || items.length === 0) {
        return (
            <main className="min-h-screen bg-[#FFFBF0] py-20">
                <div className="mx-auto max-w-4xl px-6 text-center">
                    <h2 className="mb-4 text-3xl font-extrabold text-amber-800">Thanh toán</h2>
                    <p className="mb-6 text-stone-600">Không có sản phẩm trong giỏ hàng.</p>
                    <button onClick={() => navigate("/")} className="inline-flex items-center gap-2 rounded-full bg-amber-800 px-6 py-3 text-white shadow-lg transition hover:shadow-xl">Tiếp tục mua sắm</button>
                </div>
            </main>
        )
    }

    return (
        <>
            <main className="min-h-screen bg-gradient-to-b from-[#FFF7ED] to-[#FFFBF0] py-10">
                <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                    <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                        <div>
                            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-amber-600">Checkout</p>
                            <h2 className="text-3xl font-extrabold text-amber-900">Xác nhận đơn hàng</h2>
                            <p className="mt-2 text-sm text-stone-600">Điền thông tin nhận bánh và chọn phương thức thanh toán phù hợp.</p>
                        </div>
                        <div className="rounded-2xl bg-white px-4 py-3 shadow-sm ring-1 ring-amber-100">
                            <div className="text-xs uppercase tracking-wide text-stone-500">Tổng thanh toán</div>
                            <div className="text-2xl font-black text-amber-800">{formatPrice(total)}</div>
                        </div>
                    </div>

                    <div className="grid gap-6 lg:grid-cols-2">
                        <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-stone-100">
                            <div className="mb-5">
                                <h3 className="text-xl font-bold text-stone-900">Thông tin nhận bánh</h3>
                                <p className="mt-1 text-sm text-stone-500">Nhập thông tin người nhận và ghi chú đơn hàng nếu cần.</p>
                            </div>

                            <div className="space-y-4">
                                <div>
                                    <label className="mb-2 block text-sm font-medium text-stone-700">Tên người nhận</label>
                                    <input
                                        type="text"
                                        value={recipientName}
                                        onChange={(e) => setRecipientName(e.target.value)}
                                        placeholder="Ví dụ: Nguyễn Văn A"
                                        className="w-full rounded-2xl border border-stone-200 bg-stone-50 px-4 py-3 text-sm outline-none transition focus:border-amber-400 focus:bg-white focus:ring-2 focus:ring-amber-100"
                                    />
                                </div>

                                <div>
                                    <label className="mb-2 block text-sm font-medium text-stone-700">Số điện thoại</label>
                                    <input
                                        type="tel"
                                        value={recipientPhone}
                                        onChange={(e) => setRecipientPhone(e.target.value)}
                                        placeholder="Ví dụ: 0912345678"
                                        className="w-full rounded-2xl border border-stone-200 bg-stone-50 px-4 py-3 text-sm outline-none transition focus:border-amber-400 focus:bg-white focus:ring-2 focus:ring-amber-100"
                                    />
                                </div>

                                <div>
                                    <label className="mb-2 block text-sm font-medium text-stone-700">Địa chỉ nhận bánh</label>
                                    <input
                                        type="text"
                                        value={deliveryAddress}
                                        onChange={(e) => setDeliveryAddress(e.target.value)}
                                        placeholder="Nhập địa chỉ nhận bánh"
                                        className="w-full rounded-2xl border border-stone-200 bg-stone-50 px-4 py-3 text-sm outline-none transition focus:border-amber-400 focus:bg-white focus:ring-2 focus:ring-amber-100"
                                    />
                                </div>

                                <div>
                                    <label className="mb-2 block text-sm font-medium text-stone-700">Ghi chú đơn hàng</label>
                                    <textarea
                                        rows={4}
                                        value={orderNote}
                                        onChange={(e) => setOrderNote(e.target.value)}
                                        placeholder="Ví dụ: Ít đường, không nến, giao giờ hành chính..."
                                        className="w-full rounded-2xl border border-stone-200 bg-stone-50 px-4 py-3 text-sm outline-none transition focus:border-amber-400 focus:bg-white focus:ring-2 focus:ring-amber-100"
                                    />
                                </div>
                            </div>
                        </section>

                        <section className="space-y-6 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-stone-100">
                            <div>
                                <h3 className="text-xl font-bold text-stone-900">Tóm tắt đơn hàng</h3>
                                <p className="mt-1 text-sm text-stone-500">Kiểm tra lại sản phẩm, số lượng và tổng tiền trước khi thanh toán.</p>
                            </div>

                            <div className="space-y-3 max-h-[360px] overflow-auto pr-1">
                                {items.map((it, idx) => (
                                    <div key={idx} className="flex items-center gap-3 rounded-2xl border border-stone-100 bg-stone-50 p-3">
                                        <img src={it.image} alt={it.name} className="h-16 w-16 rounded-2xl object-cover" />
                                        <div className="min-w-0 flex-1">
                                            <div className="truncate font-semibold text-stone-900">{it.name}</div>
                                            <div className="mt-1 text-xs text-stone-500">Số lượng: {it.qty || 1}</div>
                                            {it.size && <div className="text-xs text-stone-500">Kích thước: {it.size}</div>}
                                        </div>
                                        <div className="text-right">
                                            <div className="text-sm font-bold text-amber-800">{formatPrice(Number(it.price || 0) * Number(it.qty || 1))}</div>
                                            <div className="text-xs text-stone-500">{formatPrice(it.price)}</div>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            <div className="rounded-2xl bg-amber-50 p-4 ring-1 ring-amber-100">
                                <div className="flex items-center justify-between text-sm text-stone-600">
                                    <span>Tạm tính</span>
                                    <span>{formatPrice(total)}</span>
                                </div>
                                <div className="mt-2 flex items-center justify-between text-lg font-black text-amber-900">
                                    <span>Tổng cộng</span>
                                    <span>{formatPrice(total)}</span>
                                </div>
                            </div>

                            <div>
                                <h4 className="text-sm font-semibold text-stone-900">Phương thức thanh toán</h4>
                                <div className="mt-3 grid gap-3">
                                    {PAYMENT_METHODS.map((method) => (
                                        <label key={method.id} className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition ${paymentMethod === method.id ? "border-amber-400 bg-amber-50 ring-1 ring-amber-100" : "border-stone-200 bg-white hover:border-amber-200"}`}>
                                            <input
                                                type="radio"
                                                name="payment"
                                                checked={paymentMethod === method.id}
                                                onChange={() => setPaymentMethod(method.id)}
                                                className="mt-1 h-4 w-4 border-stone-300 text-amber-600 focus:ring-amber-500"
                                            />
                                            <div className="flex-1">
                                                <div className="font-semibold text-stone-900">{method.label}</div>
                                                <div className="text-sm text-stone-500">{method.description}</div>
                                            </div>
                                        </label>
                                    ))}
                                </div>
                            </div>

                            <div className="rounded-2xl border border-stone-200 bg-stone-50 p-4">
                                <label className="flex cursor-pointer items-start gap-3">
                                    <input
                                        type="checkbox"
                                        checked={refundBankEnabled}
                                        onChange={(e) => setRefundBankEnabled(e.target.checked)}
                                        className="mt-1 h-4 w-4 rounded border-stone-300 text-amber-600 focus:ring-amber-500"
                                    />
                                    <span className="text-sm text-stone-700">Tôi muốn nhập tài khoản ngân hàng để nhận hoàn tiền tự động nếu xảy ra sự cố hủy đơn</span>
                                </label>

                                {refundBankEnabled && (
                                    <div className="mt-4 grid gap-3">
                                        <div>
                                            <label className="mb-2 block text-sm font-medium text-stone-700">Tên chủ tài khoản</label>
                                            <input type="text" value={bankAccountName} onChange={(e) => setBankAccountName(e.target.value)} className="w-full rounded-2xl border border-stone-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-amber-400 focus:ring-2 focus:ring-amber-100" placeholder="Nguyễn Văn A" />
                                        </div>
                                        <div>
                                            <label className="mb-2 block text-sm font-medium text-stone-700">Số tài khoản</label>
                                            <input type="text" value={bankAccountNumber} onChange={(e) => setBankAccountNumber(e.target.value)} className="w-full rounded-2xl border border-stone-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-amber-400 focus:ring-2 focus:ring-amber-100" placeholder="0123456789" />
                                        </div>
                                        <div>
                                            <label className="mb-2 block text-sm font-medium text-stone-700">Ngân hàng nhận</label>
                                            <input type="text" value={bankName} onChange={(e) => setBankName(e.target.value)} className="w-full rounded-2xl border border-stone-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-amber-400 focus:ring-2 focus:ring-amber-100" placeholder="Vietcombank" />
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className="space-y-3 pt-2">
                                <button onClick={() => setShowConfirmModal(true)} disabled={loading} className="w-full rounded-full bg-amber-800 px-4 py-3 font-semibold text-white shadow-sm transition hover:bg-amber-900 disabled:cursor-not-allowed disabled:opacity-60">{loading ? "Đang xử lý..." : "Thanh toán / Đặt hàng"}</button>
                                <button onClick={() => navigate("/cart")} className="w-full rounded-full border border-stone-200 px-4 py-3 text-center font-medium text-stone-700 transition hover:bg-stone-50">Quay lại giỏ hàng</button>
                            </div>
                        </section>
                    </div>
                </div>
            </main>

            <ConfirmModal
                open={showConfirmModal}
                onClose={() => setShowConfirmModal(false)}
                onConfirm={handleSubmitOrder}
                items={items}
                total={total}
                recipientName={recipientName}
                recipientPhone={recipientPhone}
                branchPickup={addressLabel}
                paymentMethod={paymentMethod}
                refundBankEnabled={refundBankEnabled}
                bankAccountName={bankAccountName}
                bankAccountNumber={bankAccountNumber}
                bankName={bankName}
                loading={confirmLoading || loading}
            />

            {showPaymentModal && paymentPreview && (
                <PaymentModal
                    open={showPaymentModal}
                    onClose={closePaymentModal}
                    onPay={goToPaymentUrl}
                    paymentPreview={paymentPreview}
                />
            )}
        </>
    )
}

function ConfirmModal({ open, onClose, onConfirm, items, total, recipientName, recipientPhone, branchPickup, paymentMethod, refundBankEnabled, bankAccountName, bankAccountNumber, bankName, loading }) {
    if (!open) return null

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
            <div className="absolute inset-0 bg-black/40" onClick={onClose} />
            <div className="relative z-10 w-full max-w-3xl rounded-3xl bg-white p-6 shadow-2xl">
                <div className="flex items-start justify-between gap-4 border-b border-stone-100 pb-4">
                    <div>
                        <h3 className="text-xl font-bold text-stone-900">Xác nhận đơn hàng</h3>
                        <p className="mt-1 text-sm text-stone-500">Vui lòng kiểm tra lại thông tin trước khi gửi đơn.</p>
                    </div>
                    <button onClick={onClose} className="rounded-full border border-stone-200 px-3 py-1 text-sm text-stone-600 hover:bg-stone-50">Đóng</button>
                </div>

                <div className="mt-5 grid gap-5 lg:grid-cols-[1.4fr_0.9fr]">
                    <div className="space-y-3">
                        {items.map((it, idx) => (
                            <div key={idx} className="flex items-center justify-between gap-3 rounded-2xl bg-stone-50 p-3">
                                <div>
                                    <div className="font-semibold text-stone-900">{it.name}</div>
                                    <div className="text-xs text-stone-500">Số lượng: {it.qty || 1}</div>
                                </div>
                                <div className="font-bold text-amber-800">{formatPrice(Number(it.price || 0) * Number(it.qty || 1))}</div>
                            </div>
                        ))}
                    </div>

                    <div className="space-y-3 rounded-2xl border border-stone-100 bg-stone-50 p-4">
                        <div className="flex items-center justify-between text-sm"><span className="text-stone-500">Người nhận</span><span className="font-semibold text-stone-900">{recipientName}</span></div>
                        <div className="flex items-center justify-between text-sm"><span className="text-stone-500">Số điện thoại</span><span className="font-semibold text-stone-900">{recipientPhone}</span></div>
                        <div className="flex items-center justify-between text-sm"><span className="text-stone-500">Chi nhánh</span><span className="font-semibold text-stone-900 text-right">{branchPickup}</span></div>
                        <div className="flex items-center justify-between text-sm"><span className="text-stone-500">Thanh toán</span><span className="font-semibold text-stone-900">{getPaymentMethodLabel(paymentMethod)}</span></div>
                        <div className="flex items-center justify-between border-t border-stone-200 pt-3 text-sm font-bold text-amber-800"><span>Tổng tiền</span><span>{formatPrice(total)}</span></div>
                        {refundBankEnabled && (
                            <div className="rounded-2xl bg-white p-3 text-sm text-stone-700 ring-1 ring-stone-200">
                                <div className="font-semibold text-stone-900">Thông tin hoàn tiền dự phòng</div>
                                <div className="mt-1">Chủ tài khoản: {bankAccountName || "Chưa nhập"}</div>
                                <div>Số tài khoản: {bankAccountNumber || "Chưa nhập"}</div>
                                <div>Ngân hàng: {bankName || "Chưa nhập"}</div>
                            </div>
                        )}
                    </div>
                </div>

                <div className="mt-6 flex justify-end gap-3">
                    <button onClick={onClose} className="rounded-full border border-stone-200 px-5 py-2.5 text-sm font-medium text-stone-700 hover:bg-stone-50">Hủy</button>
                    <button onClick={onConfirm} disabled={loading} className="rounded-full bg-amber-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-amber-900 disabled:cursor-not-allowed disabled:opacity-60">{loading ? "Đang xử lý..." : "Xác nhận đặt hàng"}</button>
                </div>
            </div>
        </div>
    )
}

function PaymentModal({ open, onClose, onPay, paymentPreview }) {
    if (!open || !paymentPreview) return null

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
            <div className="absolute inset-0 bg-black/50" onClick={onClose} />
            <div className="relative z-10 w-full max-w-xl rounded-3xl bg-white p-6 shadow-2xl">
                <div className="flex items-start justify-between gap-4 border-b border-stone-100 pb-4">
                    <div>
                        <h3 className="text-xl font-bold text-stone-900">Thanh toán trực tuyến</h3>
                        <p className="mt-1 text-sm text-stone-500">Hoàn tất thanh toán để đơn hàng được cập nhật sang trạng thái PAID.</p>
                    </div>
                    <button onClick={onClose} className="rounded-full border border-stone-200 px-3 py-1 text-sm text-stone-600 hover:bg-stone-50">Đóng</button>
                </div>

                <div className="mt-5 space-y-4">
                    <div className="rounded-2xl bg-stone-50 p-4 text-sm text-stone-700">
                        <div className="flex justify-between gap-3"><span className="text-stone-500">Mã đơn</span><span className="font-semibold">{paymentPreview.orderId}</span></div>
                        <div className="mt-2 flex justify-between gap-3"><span className="text-stone-500">Phương thức</span><span className="font-semibold">{getPaymentMethodLabel(paymentPreview.paymentMethod)}</span></div>
                        {paymentPreview.paymentCode && <div className="mt-2 flex justify-between gap-3"><span className="text-stone-500">Mã thanh toán</span><span className="font-semibold">{paymentPreview.paymentCode}</span></div>}
                    </div>

                    {paymentPreview.qrCode && (
                        <div className="flex flex-col items-center gap-3 rounded-2xl border border-stone-100 bg-white p-4">
                            <img src={paymentPreview.qrCode} alt="QR thanh toán" className="h-64 w-64 rounded-2xl object-contain" />
                            <div className="text-center text-sm text-stone-500">Quét QR để thanh toán ngay trong ứng dụng ngân hàng / ví điện tử.</div>
                        </div>
                    )}

                    <div className="flex justify-center pt-2">
                        <button onClick={onClose} className="rounded-full border border-stone-200 px-5 py-2.5 text-sm font-medium text-stone-700 hover:bg-stone-50">
                            Đóng cửa sổ
                        </button>
                    </div>
                </div>
            </div>
        </div>
    )
}

export { ConfirmModal }
