import { useEffect, useState } from "react"
import { useParams, useNavigate } from "react-router-dom"
import orderApi from "../cart/apis/orderApi"

function formatPrice(v) {
    if (v == null) return ""
    return Number(v).toLocaleString("vi-VN") + "₫"
}

function normalizeStatus(value) {
    return value ? String(value).toUpperCase() : ""
}

// 🚀 Đồng bộ toàn bộ trạng thái mở rộng từ schema PostgreSQL
function statusLabel(status) {
    if (!status) return ''
    switch (status.toUpperCase()) {
        case 'PENDING': return 'Chờ thanh toán'
        case 'PAID': return 'Đã thanh toán'
        case 'CONFIRMED': return 'Đã xác nhận đơn'
        case 'BAKING': return 'Đang nướng bánh'
        case 'READY': return 'Sẵn sàng giao bánh'
        case 'COMPLETED': case 'HOAN_THANH': return 'Đã hoàn thành'
        case 'REFUND_PENDING': return 'Chờ hoàn tiền'
        case 'CANCELLED': case 'DA_HUY': return 'Đã hủy đơn'
        default: return status
    }
}

// 🚀 Tối ưu màu sắc Badge trực quan bắt mắt phục vụ demo đồ án
function statusClass(status) {
    if (!status) return 'bg-stone-100 text-stone-800'
    switch (status.toUpperCase()) {
        case 'PENDING': return 'bg-amber-50 text-amber-700 border border-amber-200'
        case 'PAID': return 'bg-teal-50 text-teal-700 border border-teal-200'
        case 'CONFIRMED': return 'bg-sky-50 text-sky-700 border border-sky-200'
        case 'BAKING': return 'bg-orange-50 text-orange-700 border border-orange-200'
        case 'READY': return 'bg-indigo-50 text-indigo-700 border border-indigo-200'
        case 'COMPLETED': case 'HOAN_THANH': return 'bg-emerald-50 text-emerald-700 border border-emerald-200'
        case 'REFUND_PENDING': return 'bg-fuchsia-50 text-fuchsia-700 border border-fuchsia-200'
        case 'CANCELLED': case 'DA_HUY': return 'bg-rose-50 text-rose-700 border border-rose-200'
        default: return 'bg-stone-100 text-stone-800'
    }
}

export default function OrderDetailPage() {
    const { id } = useParams()
    const navigate = useNavigate()
    const [order, setOrder] = useState(null)
    const [loading, setLoading] = useState(true)
    const [refreshing, setRefreshing] = useState(false)

    const fetchOrder = async (silent = false) => {
        if (!silent) setLoading(true)
        else setRefreshing(true)

        try {
            const res = await orderApi.get(id)
            setOrder(res.data?.data || res.data)
        } catch (err) {
            console.warn('Failed to fetch order', err)
            setOrder(null)
        } finally {
            if (!silent) setLoading(false)
            else setRefreshing(false)
        }
    }

    useEffect(() => {
        let mounted = true
        if (!mounted) return
        fetchOrder()
        return () => { mounted = false }
    }, [id])

    useEffect(() => {
        if (!id) return
        const timer = setInterval(() => {
            fetchOrder(true)
        }, 5000)
        return () => clearInterval(timer)
    }, [id])

    if (loading) {
        return (
            <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#FFFBF0]">
                <div className="h-10 w-10 animate-spin rounded-full border-4 border-amber-800 border-t-transparent"></div>
                <div className="text-stone-600 font-medium animate-pulse">Đang tải chi tiết đơn hàng...</div>
            </div>
        )
    }

    if (!order) {
        return (
            <main className="min-h-screen bg-[#FFFBF0] py-20">
                <div className="mx-auto max-w-4xl px-6 text-center">
                    <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-rose-50 text-rose-600">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="h-8 w-8">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9 3.75h.008v.008H12v-.008Z" />
                        </svg>
                    </div>
                    <h2 className="text-2xl font-bold text-stone-800">Không có đơn hàng nào</h2>
                    <p className="mt-2 text-stone-500 text-sm">Đơn hàng này không tồn tại trong hệ thống hoặc chưa có dữ liệu.</p>
                    <button onClick={() => navigate('/orders')} className="mt-6 rounded-full bg-amber-800 px-6 py-2.5 text-sm font-semibold text-white transition-all hover:bg-amber-900 shadow-md">
                        Quay lại danh sách
                    </button>
                </div>
            </main>
        )
    }

    return (
        <main className="min-h-screen bg-gradient-to-b from-[#FFF7ED] to-[#FFFBF0] py-12 text-stone-800 antialiased">
            <div className="mx-auto max-w-3xl px-4 sm:px-6">

                {/* ── HEADER ĐƠN HÀNG ── */}
                <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-stone-200/60 pb-6">
                    <div>
                        <div className="flex items-center gap-3">
                            <button onClick={() => navigate('/orders')} className="group rounded-full p-1.5 text-stone-500 hover:bg-stone-200/50 transition-all">
                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="h-5 w-5 group-hover:-translate-x-0.5 transition-transform">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18" />
                                </svg>
                            </button>
                            <h2 className="text-2xl font-extrabold text-stone-800 tracking-tight">Chi tiết đơn hàng</h2>
                        </div>
                        <div className="mt-2 space-y-1 pl-9">
                            <div className="text-xs font-mono text-stone-500">ID: <span className="text-stone-700 font-semibold">{order.id}</span></div>
                            <div className="text-xs text-stone-500">Thời gian đặt: {new Date(order.createdAt || order.ngayDatHang || Date.now()).toLocaleString('vi-VN')}</div>
                        </div>
                    </div>
                    <div className="flex flex-row justify-between items-center sm:flex-col sm:items-end gap-2 pl-9 sm:pl-0">
                        <span className={`rounded-full px-3 py-1 text-xs font-bold tracking-wide shadow-sm uppercase ${statusClass(order.status || order.trangThai)}`}>
                            {statusLabel(order.status || order.trangThai)}
                        </span>
                        <div className="flex items-center gap-2 text-sm text-stone-500">
                            {refreshing && <span className="text-[11px] font-semibold text-amber-700">Đang đồng bộ trạng thái...</span>}
                            <span>Thành tiền: <span className="text-lg font-black text-amber-800">{formatPrice(order.totalAmount || order.tongTien || order.total || 0)}</span></span>
                        </div>
                    </div>
                </div>

                <div className="space-y-6 rounded-2xl bg-white p-6 shadow-sm border border-stone-100">

                    {/* ── PHƯƠNG THỨC THANH TOÁN ── */}
                    <div className="border-b border-stone-100 pb-5">
                        <div className="flex items-center gap-2 font-bold text-stone-800 text-sm mb-2">
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="h-4 w-4 text-amber-700">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 8.25h19.5M2.25 9h19.5m-16.5 5.25h6m-6 2.25h3m-3.75 3h15a2.25 2.25 0 0 0 2.25-2.25V6.75A2.25 2.25 0 0 0 19.5 4.5h-15a2.25 2.25 0 0 0-2.25 2.25v10.5A2.25 2.25 0 0 0 4.5 19.5Z" />
                            </svg>
                            Phương thức thanh toán
                        </div>
                        <div className="text-stone-700 font-medium pl-6 text-sm">{order.paymentMethod || 'Thanh toán khi nhận hàng (CASH)'}</div>

                        {/* Hiển thị chi tiết ngân hàng hoàn tiền khi chọn thanh toán điện tử */}
                        {(order.paymentMethod && ['VNPAY', 'STRIPE', 'SEPAY'].includes(normalizeStatus(order.paymentMethod))) && (
                            <div className="mt-3 ml-6 rounded-xl bg-stone-50 p-3 text-xs text-stone-600 border border-stone-100 space-y-1.5 max-w-md">
                                <div className="font-semibold text-stone-500 border-b border-stone-200/60 pb-1 mb-1">THÔNG TIN HOÀN TIỀN DỰ PHÒNG</div>
                                {order.bankAccountName && <div> Chủ tài khoản: <span className="font-semibold text-stone-800 uppercase">{order.bankAccountName}</span></div>}
                                {order.bankAccountNumber && <div> Số tài khoản: <span className="font-semibold text-stone-800 font-mono">{order.bankAccountNumber}</span></div>}
                                {order.bankName && <div> Ngân hàng nhận: <span className="font-semibold text-stone-800">{order.bankName}</span></div>}
                            </div>
                        )}
                    </div>

                    {/* ── DANH SÁCH SẢN PHẨM BÁNH ── */}
                    <div className="border-b border-stone-100 pb-5">
                        <div className="flex items-center gap-2 font-bold text-stone-800 text-sm mb-4">
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="h-4 w-4 text-amber-700">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 10.5V6a3.75 3.75 0 1 0-7.5 0v4.5m11.356-1.993 1.263 12c.07.665-.45 1.243-1.119 1.243H4.25a1.125 1.125 0 0 1-1.12-1.243l1.264-12A1.125 1.125 0 0 1 5.513 7.5h12.974c.576 0 1.059.435 1.119 1.007ZM8.625 10.5a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm7.5 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Z" />
                            </svg>
                            Danh mục sản phẩm đặt mua
                        </div>
                        <div className="divide-y divide-stone-100">
                            {(order.items || []).map((it, idx) => (
                                <div key={idx} className="flex items-center gap-4 py-3.5 first:pt-0 last:pb-0">
                                    <img
                                        src={it.imageUrl || it.image || 'https://placehold.co/100x100?text=SweetBakery'}
                                        alt={it.productName || it.name}
                                        className="h-14 w-14 rounded-xl border border-stone-100 bg-stone-50 object-cover shadow-xs"
                                    />
                                    <div className="flex-1 min-w-0">
                                        <div className="font-semibold text-stone-800 text-sm truncate">{it.productName || it.name}</div>
                                        <div className="text-xs text-stone-400 mt-0.5">Số lượng: <span className="font-bold text-stone-600">{it.quantity || it.qty} chiếc</span></div>
                                    </div>
                                    <div className="text-right">
                                        <div className="text-sm font-bold text-stone-800">
                                            {formatPrice((it.productPrice || it.price || it.unitPrice || 0) * (it.quantity || it.qty || 1))}
                                        </div>
                                        <div className="text-[10px] text-stone-400 mt-0.5">Đơn giá: {formatPrice(it.productPrice || it.price || it.unitPrice || 0)}</div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* ── TIMELINE TIẾN TRÌNH ĐƠN HÀNG (QUAN TRỌNG ĐỂ LẤY ĐIỂM) ── */}
                    {order.statusLogs && order.statusLogs.length > 0 && (
                        <div className="pt-2">
                            <div className="flex items-center gap-2 font-bold text-stone-800 text-sm mb-5">
                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="h-4 w-4 text-amber-700">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 0 0 2.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 0 0-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75 0 0 0 .75-.75 2.25 2.25 0 0 0-.1-.664m-5.8 0A2.251 2.251 0 0 1 13.5 2.25H15c1.03 0 1.9.693 2.166 1.638m-7.377 2.24a4.5 4.5 0 1 1 9.01 0c0 .243-.003.485-.01.726" />
                                </svg>
                                Nhật ký cập nhật trạng thái đơn hàng
                            </div>
                            <div className="relative border-l border-stone-200/80 ml-3.5 space-y-5">
                                {order.statusLogs.map((log, idx) => (
                                    <div key={log.id || idx} className="relative pl-6">
                                        {/* Điểm nút Timeline sáng màu khi ở bước hiện tại */}
                                        <div className={`absolute -left-1.5 top-1.5 h-3 w-3 rounded-full border-2 border-white shadow-xs transition-all ${idx === 0 ? 'bg-amber-700 ring-4 ring-amber-100' : 'bg-stone-300'}`}></div>

                                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-stone-400 mb-0.5">
                                            <span className="font-medium text-stone-500">{new Date(log.createdAt).toLocaleString('vi-VN')}</span>
                                            <span className="inline-flex items-center rounded-md bg-stone-50 px-1.5 py-0.5 text-[10px] font-semibold text-stone-500 border border-stone-200/40">
                                                Tác nhân: {log.actorRole || 'Hệ thống'}
                                            </span>
                                        </div>
                                        <div className={`text-sm font-bold ${idx === 0 ? 'text-stone-900' : 'text-stone-600'}`}>
                                            {statusLabel(log.toStatus)}
                                        </div>
                                        {log.note && (
                                            <div className="text-xs text-stone-500 mt-1 bg-stone-50 border border-stone-100/70 p-2 rounded-xl italic inline-block">
                                                "{log.note}"
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* ── NÚT ĐIỀU HƯỚNG QUAY LẠI ── */}
                    <div className="mt-8 flex justify-end border-t border-stone-100 pt-5">
                        <button
                            onClick={() => navigate('/orders')}
                            className="rounded-full bg-amber-800 px-6 py-2 text-sm font-bold text-white shadow-sm transition-all hover:bg-amber-900 hover:shadow-md active:scale-98"
                        >
                            Quay lại danh sách đơn hàng
                        </button>
                    </div>
                </div>
            </div>
        </main>
    )
}