import { useEffect, useMemo, useState } from 'react'
import QRCode from 'qrcode'
import { Crown, Gem, History, Headphones, ShieldCheck, Zap, Handshake, Mail, Facebook, LogIn, UserPlus, Download, UploadCloud } from 'lucide-react'
import { api, API_BASE } from './services/api'
import { bankAccount, createVietQrPayload } from './services/vietqr'

type Package = { id:number; echoes:number; bonus:number; priceVnd:number }
type Server = { id:number; name:string }
type Order = { id:number; orderCode:string; gameUid:string; server:string; package:string; totalAmountVnd:number; status:string; createdAtUtc:string; completedAtUtc?:string|null; hasReceipt:boolean; customerName?:string; customerEmail?:string|null }
type PaymentOrder = Pick<Order, 'id'|'orderCode'|'totalAmountVnd'>
type AuthResponse = { token:string; displayName:string; isAdmin?:boolean }
type CreateOrderResponse = PaymentOrder
type AdminStatistics = { totalOrders:number; awaitingPaymentOrders:number; revenueOrders:number; rejectedOrders:number; revenueVnd:number }
type AdminUser = { id:string; displayName:string; email:string|null; isAdmin:boolean; createdAtUtc:string; orderCount:number }
type CaptchaChallenge = { token:string; question:string }
const fallbackPackages:Package[] = [
  {id:1,echoes:60,bonus:6,priceVnd:22000},{id:2,echoes:185,bonus:18,priceVnd:67000},
  {id:3,echoes:305,bonus:30,priceVnd:111000},{id:4,echoes:690,bonus:69,priceVnd:221000},
  {id:5,echoes:2025,bonus:202,priceVnd:668000},{id:6,echoes:3330,bonus:333,priceVnd:1107000},
  {id:7,echoes:6590,bonus:659,priceVnd:2178000}
]
const money = (n:number) => new Intl.NumberFormat('vi-VN').format(n)+'đ'
const dateTime = (value?:string|null) => value
  ? new Date(value).toLocaleString('vi-VN', { day:'2-digit', month:'2-digit', year:'numeric', hour:'2-digit', minute:'2-digit', second:'2-digit' })
  : 'Chưa có'

export default function App() {
  const [packages,setPackages] = useState<Package[]>(fallbackPackages)
  const [servers,setServers] = useState<Server[]>([])
  const [selected,setSelected] = useState(1)
  const [uid,setUid] = useState('')
  const [creatingOrder,setCreatingOrder] = useState(false)
  const [inGameAgeVerified,setInGameAgeVerified] = useState(false)
  const [server,setServer] = useState(1)
  const [token,setToken] = useState(localStorage.getItem('echoes_token') || '')
  const [user,setUser] = useState(localStorage.getItem('echoes_user') || '')
  const [page,setPage] = useState<'home'|'login'|'register'|'history'|'payment'|'admin'>('home')
  const [orders,setOrders] = useState<Order[]>([])
  const [paymentOrder,setPaymentOrder] = useState<PaymentOrder|null>(null)
  const [qrDataUrl,setQrDataUrl] = useState('')
  const [notice,setNotice] = useState('')
  const [authEmail,setAuthEmail] = useState('')
  const [password,setPassword] = useState('')
  const [displayName,setDisplayName] = useState('')
  const [captchaToken,setCaptchaToken] = useState('')
  const [captchaQuestion,setCaptchaQuestion] = useState('')
  const [captchaAnswer,setCaptchaAnswer] = useState('')
  const [adminOrders,setAdminOrders] = useState<Order[]>([])
  const [adminUsers,setAdminUsers] = useState<AdminUser[]>([])
  const [adminTab,setAdminTab] = useState<'orders'|'users'>('orders')
  const [adminStats,setAdminStats] = useState<AdminStatistics>({totalOrders:0,awaitingPaymentOrders:0,revenueOrders:0,rejectedOrders:0,revenueVnd:0})
  const [orderSearch,setOrderSearch] = useState('')
  const [userSearch,setUserSearch] = useState('')
  const [isAdmin,setIsAdmin] = useState(localStorage.getItem('echoes_is_admin') === 'true')
  const [ageConfirmed,setAgeConfirmed] = useState(() => sessionStorage.getItem('echoes_age_confirmed') === 'true')
  const [ageCheckbox,setAgeCheckbox] = useState(false)
  const [purchaseGuideRead,setPurchaseGuideRead] = useState(false)
  const [ageDeclined,setAgeDeclined] = useState(false)
  const current = useMemo(()=>packages.find(p=>p.id===selected),[packages,selected])
  const normalizedOrderSearch = orderSearch.trim().toLowerCase()
  const filteredHistoryOrders = useMemo(() => orders.filter(order =>
    `${order.orderCode} ${order.gameUid} ${order.server} ${order.package} ${order.status} ${order.createdAtUtc}`
      .toLowerCase().includes(normalizedOrderSearch)), [orders, normalizedOrderSearch])
  const filteredAdminOrders = useMemo(() => adminOrders.filter(order =>
    `${order.orderCode} ${order.gameUid} ${order.server} ${order.package} ${order.status} ${order.customerName ?? ''} ${order.customerEmail ?? ''} ${order.createdAtUtc}`
      .toLowerCase().includes(normalizedOrderSearch)), [adminOrders, normalizedOrderSearch])
  const filteredAdminUsers = useMemo(() => adminUsers.filter(account =>
    `${account.displayName} ${account.email ?? ''} ${account.id} ${account.isAdmin ? 'Admin' : 'Khách hàng'}`
      .toLowerCase().includes(userSearch.trim().toLowerCase())), [adminUsers, userSearch])

  async function refreshCaptcha() {
    try {
      const challenge = await api<CaptchaChallenge>('/api/auth/captcha')
      setCaptchaToken(challenge.token)
      setCaptchaQuestion(challenge.question)
      setCaptchaAnswer('')
    } catch(error) {
      setNotice(String(error))
    }
  }

  useEffect(()=> {
    api<Package[]>('/api/packages').then(d=>{if(d.length)setPackages(d)}).catch(()=>{})
    api<Server[]>('/api/servers').then(d=>{if(d.length)setServers(d);else setServers([{id:1,name:'Asia'},{id:2,name:'Europe-America'},{id:3,name:'Japan'}])}).catch(()=>setServers([{id:1,name:'Asia'},{id:2,name:'Europe-America'},{id:3,name:'Japan'}]))
  },[])
  useEffect(()=> {
    if(page==='register') void refreshCaptcha()
  },[page])
  useEffect(()=> {
    if (!paymentOrder) { setQrDataUrl(''); return }
    let active = true
    try {
      const payload = createVietQrPayload(paymentOrder.orderCode, paymentOrder.totalAmountVnd)
      QRCode.toDataURL(payload,{width:280,margin:2,errorCorrectionLevel:'M'})
        .then(url=>{if(active)setQrDataUrl(url)})
        .catch(error=>{if(active)setNotice(String(error))})
    } catch(error) {
      setNotice(String(error))
    }
    return ()=>{active=false}
  },[paymentOrder])
  async function authenticate(kind:'login'|'register') {
    const email = authEmail.trim()
    if(kind==='register') {
      if(!/^[A-Z0-9._%+-]+@gmail\.com$/i.test(email)) {
        setNotice('Vui lòng nhập địa chỉ Gmail hợp lệ (ví dụ: ten@gmail.com).')
        return
      }
      if(password.length<8||!/\d/.test(password)) {
        setNotice('Mật khẩu cần ít nhất 8 ký tự và có ít nhất 1 chữ số.')
        return
      }
      if(!captchaToken||!captchaAnswer.trim()) {
        setNotice('Vui lòng hoàn thành CAPTCHA.')
        return
      }
    }
    try {
      const body = kind==='login' ? {email,password} : {displayName,email,password,captchaToken,captchaAnswer}
      const data = await api<AuthResponse>('/api/auth/'+kind,{method:'POST',body:JSON.stringify(body)})
      setToken(data.token); setUser(data.displayName || displayName); localStorage.setItem('echoes_token',data.token); localStorage.setItem('echoes_user',data.displayName || displayName)
      setIsAdmin(Boolean(data.isAdmin)); localStorage.setItem('echoes_is_admin',String(Boolean(data.isAdmin)))
      setNotice('Đăng nhập thành công.'); setPage('home')
    } catch(e) {
      setNotice(String(e))
      if(kind==='register') await refreshCaptcha()
    }
  }
  async function createOrder() {
    if (creatingOrder) return
    if (!ageConfirmed) { setNotice('Vui lòng xác nhận bạn đã đủ 18 tuổi trước khi nạp gói.'); return }
    if (!inGameAgeVerified) { setNotice('Vui lòng hoàn tất xác minh tuổi 18+ trong Identity V trước khi mua.'); return }
    if (!token) { setPage('login'); setNotice('Vui lòng đăng nhập trước khi đặt hàng.'); return }
    if (!/^[0-9]{1,40}$/.test(uid.trim())) { setNotice('UID chỉ được chứa chữ số và tối đa 40 ký tự.'); return }
    setCreatingOrder(true)
    try {
      const data = await api<CreateOrderResponse>('/api/orders',{method:'POST',body:JSON.stringify({gameUid:uid,gameServerId:server,packageId:selected,hasVerifiedAgeInGame:inGameAgeVerified})},token)
      setPaymentOrder(data)
      setInGameAgeVerified(false)
      setNotice('Đã tạo đơn hàng. Quét mã QR để thanh toán.')
      setPage('payment')
    } catch(e) { setNotice(String(e)) }
    finally { setCreatingOrder(false) }
  }
  function confirmAge() {
    sessionStorage.setItem('echoes_age_confirmed', 'true')
    setAgeConfirmed(true)
  }
  function openPayment(order:PaymentOrder) { setPaymentOrder(order); setPage('payment') }
  async function loadOrders() {
    if (!token) {
      setPage('login')
      setNotice('Vui lòng đăng nhập để xem lịch sử đơn hàng.')
      return
    }
    try { setOrders(await api<Order[]>('/api/orders/my',{},token)); setPage('history') } catch(e) { setNotice(String(e)) }
  }
  async function loadAdmin() {
    try {
      const [ordersData,statsData] = await Promise.all([
        api<Order[]>('/api/admin/orders',{},token),
        api<AdminStatistics>('/api/admin/stats',{},token)
      ])
      setAdminOrders(ordersData); setAdminStats(statsData); setAdminTab('orders'); setPage('admin')
    } catch(e) { setNotice('Không có quyền Admin hoặc API chưa chạy.') }
  }
  async function loadAdminUsers() {
    try {
      setAdminUsers(await api<AdminUser[]>('/api/admin/users',{},token))
      setAdminTab('users')
      setPage('admin')
    } catch(e) { setNotice('Không có quyền Admin hoặc API chưa chạy.') }
  }
  async function confirmPayment(orderId:number) {
    try {
      await api(`/api/admin/orders/${orderId}/confirm-payment`,{method:'POST'},token)
      setNotice('Đã xác nhận nhận được thanh toán.')
      await loadAdmin()
    } catch(e) { setNotice(String(e)) }
  }
  async function rejectOrder(orderId:number) {
    try {
      await api(`/api/admin/orders/${orderId}/reject`,{method:'POST'},token)
      setNotice('Đã từ chối đơn hàng.')
      await loadAdmin()
    } catch(e) { setNotice(String(e)) }
  }
  async function deleteOrder(order:Order) {
    if (!window.confirm(`Xóa đơn ${order.orderCode}? Thao tác này không thể hoàn tác.`)) return
    try {
      await api(`/api/admin/orders/${order.id}`,{method:'DELETE'},token)
      setNotice(`Đã xóa đơn ${order.orderCode}.`)
      await loadAdmin()
    } catch(e) { setNotice(String(e)) }
  }
  async function deleteUser(account:AdminUser) {
    if (!window.confirm(`Xóa tài khoản ${account.email ?? account.displayName} cùng toàn bộ ${account.orderCount} đơn hàng và bill? Thao tác này không thể hoàn tác.`)) return
    try {
      await api(`/api/admin/users/${encodeURIComponent(account.id)}`,{method:'DELETE'},token)
      const [usersData,ordersData,statsData] = await Promise.all([
        api<AdminUser[]>('/api/admin/users',{},token),
        api<Order[]>('/api/admin/orders',{},token),
        api<AdminStatistics>('/api/admin/stats',{},token)
      ])
      setAdminUsers(usersData); setAdminOrders(ordersData); setAdminStats(statsData)
      setNotice('Đã xóa tài khoản cùng đơn hàng và bill liên quan.')
    } catch(e) { setNotice(String(e)) }
  }
  async function uploadReceipt(orderId:number,file?:File) {
    if (!file) return
    const form=new FormData(); form.append('file',file)
    try { await api(`/api/admin/orders/${orderId}/receipt`,{method:'POST',body:form},token); setNotice('Đã lưu bill và hoàn tất đơn.'); await loadAdmin() }
    catch(e) { setNotice(String(e)) }
  }
  function logout() { setToken('');setUser('');setIsAdmin(false);localStorage.removeItem('echoes_token');localStorage.removeItem('echoes_user');localStorage.removeItem('echoes_is_admin');setPage('home') }

  return <div className="app-shell">
    <header className="topbar">
      <button className="brand" onClick={()=>setPage('home')}><span className="brand-mark"><Crown/></span><span><b>Echoes Shop</b><small>Nạp Echoes · Chạm đam mê</small></span></button>
      <nav><button onClick={()=>setPage('home')}>Trang chủ</button><button onClick={()=>void loadOrders()}><History size={17}/> Lịch sử đơn hàng</button><a href="#contact"><Headphones size={17}/> Liên hệ</a></nav>
      <div className="account">{user ? <><span>{user}</span>{isAdmin&&<button onClick={loadAdmin}><ShieldCheck size={16}/> Quản trị</button>}<button onClick={logout}>Đăng xuất</button></> : <><button onClick={()=>setPage('login')}><LogIn size={16}/> Đăng nhập</button><button className="dark" onClick={()=>setPage('register')}><UserPlus size={16}/> Đăng ký</button></>}</div>
    </header>
    <div className="hours-banner" role="status"><span className="hours-dot"/> Echoes Shop hoạt động hằng ngày từ <strong>08:00 đến 22:00</strong> (giờ Việt Nam).</div>

    <section className="hero">
      <div className="hero-copy"><span className="eyebrow">IDENTITY V · OFFICIAL-STYLE TOP-UP</span><h1>Echoes Shop</h1><p>Nạp nhanh · An toàn · Đồng hành cùng bạn</p><button className="primary" onClick={()=>document.getElementById('packages')?.scrollIntoView({behavior:'smooth'})}>Khám phá gói Echoes <span>→</span></button></div>
      <div className="moon">✧</div>
    </section>

    {notice && <div className="notice" role="status">{notice}<button onClick={()=>setNotice('')}>×</button></div>}

    {page==='home' && <main>
      <div className="section-heading" id="packages"><span className="ornament">✧</span><div><h2><Gem/> Gói Echoes</h2><p>Chọn gói phù hợp với hành trình của bạn</p></div><span className="ornament">✧</span></div>
      <div className="shop-layout">
        <section className="package-grid">{packages.map(p=><article className={'package-card '+(selected===p.id?'selected':'')} key={p.id} onClick={()=>setSelected(p.id)}>
          <div className="gem-art"><img src="/echoes.png" alt="Echoes Identity V"/><span>✦</span></div><h3>{p.echoes.toLocaleString('vi-VN')} <small>(+{p.bonus})</small></h3><strong>{money(p.priceVnd)}</strong><button onClick={e=>{e.stopPropagation();setSelected(p.id);document.getElementById('order-box')?.scrollIntoView({behavior:'smooth'})}}>Chọn gói</button>
        </article>)}</section>
        <aside className="order-panel" id="order-box"><div className="panel-title"><Crown/><h2>Đặt hàng nhanh</h2></div>
          <label>UID người chơi<input type="text" inputMode="numeric" pattern="[0-9]*" maxLength={40} value={uid} onChange={e=>setUid(e.target.value)} placeholder="Chỉ nhập chữ số"/></label>
          <label>Server<select value={server} onChange={e=>setServer(Number(e.target.value))}>{servers.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
          <label>Gói Echoes<select value={selected} onChange={e=>setSelected(Number(e.target.value))}>{packages.map(p=><option key={p.id} value={p.id}>{p.echoes} (+{p.bonus}) — {money(p.priceVnd)}</option>)}</select></label>
          <div className="game-age-confirm">
            <label><input type="checkbox" checked={inGameAgeVerified} onChange={event=>setInGameAgeVerified(event.target.checked)}/> Tôi đã hoàn tất xác minh đủ 18 tuổi trong game Identity V.</label>
            <small>iOS: chuyển vùng App Store sang Nhật Bản. Android: chuyển ngôn ngữ sang tiếng Nhật. Sau đó vào Identity V và hoàn tất xác minh tuổi 18+ trước khi tích ô này. Shop không thể tự kiểm tra trạng thái xác minh trong game.</small>
          </div>
          <div className="total"><span>Tổng tiền</span><b>{money(current?.priceVnd||0)}</b></div><button className="primary wide" disabled={creatingOrder} onClick={createOrder}>{creatingOrder?'Đang tạo đơn…':'Tạo đơn hàng →'}</button><p className="muted">Tối đa 3 đơn chờ thanh toán; mỗi tài khoản tạo tối đa 1 đơn trong 30 giây.</p>
        </aside>
      </div>
      <div className="trust-row"><div><ShieldCheck/><b>An toàn</b><small>Bảo mật thông tin</small></div><div><Zap/><b>Nhanh chóng</b><small>Xử lý đơn tận tâm</small></div><div><Handshake/><b>Uy tín</b><small>Hỗ trợ khi cần</small></div><div><Headphones/><b>Hỗ trợ</b><small>Đồng hành cùng bạn</small></div></div>
    </main>}

    {(page==='login'||page==='register') && <main className="auth-wrap"><div className="auth-card"><Crown size={34}/><h2>{page==='login'?'Đăng nhập':'Tạo tài khoản'}</h2><p>Chào mừng đến với Echoes Shop</p>{page==='register'&&<input placeholder="Tên hiển thị" value={displayName} onChange={e=>setDisplayName(e.target.value)}/>}<input type="email" placeholder={page==='register'?'Email Gmail (ten@gmail.com)':'Email'} value={authEmail} onChange={e=>setAuthEmail(e.target.value)}/><input type="password" placeholder="Mật khẩu (ít nhất 8 ký tự, có số)" value={password} onChange={e=>setPassword(e.target.value)}/>{page==='register'&&<div className="captcha-box"><label>{captchaQuestion||'Đang tải CAPTCHA'}<input type="text" inputMode="numeric" pattern="[0-9]*" value={captchaAnswer} onChange={e=>setCaptchaAnswer(e.target.value)} placeholder="Nhập kết quả phép tính"/></label><button type="button" className="text-button" onClick={refreshCaptcha}>Đổi câu hỏi</button></div>}<button className="primary wide" onClick={()=>authenticate(page)}>{page==='login'?'Đăng nhập':'Đăng ký'}</button><button className="text-button" onClick={()=>setPage(page==='login'?'register':'login')}>{page==='login'?'Chưa có tài khoản? Đăng ký':'Đã có tài khoản? Đăng nhập'}</button></div></main>}

    {page==='payment'&&paymentOrder&&<main className="content-page payment-page"><div className="section-heading"><div><h2>Thanh toán chuyển khoản</h2><p>Quét VietQR bằng ứng dụng ngân hàng; kiểm tra đúng số tiền và nội dung chuyển khoản</p></div></div><section className="payment-card"><div className="payment-qr">{qrDataUrl?<img src={qrDataUrl} alt="VietQR thanh toán đơn hàng"/>:<p>Đang tạo mã QR…</p>}</div><div className="payment-details"><h3>Thông tin chuyển khoản</h3><dl><div><dt>Ngân hàng</dt><dd>{bankAccount.bankName}</dd></div><div><dt>Chủ tài khoản</dt><dd>{bankAccount.accountName}</dd></div><div><dt>Số tài khoản</dt><dd>{bankAccount.accountNumber}</dd></div><div><dt>Số tiền</dt><dd>{money(paymentOrder.totalAmountVnd)}</dd></div><div><dt>Nội dung chuyển khoản</dt><dd>{paymentOrder.orderCode}</dd></div></dl><p className="muted">Đơn hàng <b>{paymentOrder.orderCode}</b> được shop xác nhận thủ công sau khi nhận tiền.</p><button className="primary" onClick={()=>void loadOrders()}>Xem lịch sử đơn hàng</button></div></section></main>}

    {page==='history' && <main className="content-page">
      <div className="section-heading"><div><h2><History/> Lịch sử đơn hàng</h2><p>Theo dõi đơn, thời gian mua và bill nạp game</p></div></div>
      <div className="toolbar">
        <button className="primary" onClick={()=>void loadOrders()}>Làm mới lịch sử</button>
        <input className="search-box" value={orderSearch} onChange={e=>setOrderSearch(e.target.value)} placeholder="Tìm mã đơn, UID, server, gói hoặc trạng thái"/>
      </div>
      <div className="orders">{filteredHistoryOrders.map(o=><article className="order-row" key={o.id}>
        <div><b>{o.orderCode}</b><small>UID {o.gameUid} · {o.server} · {o.package}</small><small>Mua lúc: {dateTime(o.createdAtUtc)}{o.completedAtUtc ? ` · Hoàn tất: ${dateTime(o.completedAtUtc)}` : ''}</small></div>
        <strong>{money(o.totalAmountVnd)}</strong><span className="status">{o.status}</span>
        {o.status==='AwaitingPayment'&&<button className="text-button" onClick={()=>openPayment(o)}>Thanh toán</button>}
        {o.hasReceipt&&<a className="download" href={`${API_BASE}/api/orders/${o.id}/receipt`} onClick={e=>{e.preventDefault();fetch(`${API_BASE}/api/orders/${o.id}/receipt`,{headers:{Authorization:`Bearer ${token}`}}).then(r=>r.blob()).then(blob=>{const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=`${o.orderCode}-bill`;a.click();URL.revokeObjectURL(url)})}}><Download size={16}/> Tải bill</a>}
      </article>)}{filteredHistoryOrders.length===0&&<p className="muted">Không tìm thấy đơn hàng phù hợp.</p>}</div>
    </main>}

    {page==='admin' && <main className="content-page">
      <div className="section-heading"><div><h2>Quản trị hệ thống</h2><p>Quản lý đơn hàng, tài khoản và doanh thu</p></div></div>
      <div className="admin-tabs">
        <button className={adminTab==='orders'?'primary':'admin-tab'} onClick={loadAdmin}>Đơn hàng & doanh thu</button>
        <button className={adminTab==='users'?'primary':'admin-tab'} onClick={loadAdminUsers}>Tài khoản</button>
      </div>
      {adminTab==='orders'?<>
        <section className="admin-stats">
          <article><small>Doanh thu đã nhận</small><strong>{money(adminStats.revenueVnd)}</strong><span>{adminStats.revenueOrders} đơn đã thanh toán</span></article>
          <article><small>Tổng đơn hàng</small><strong>{adminStats.totalOrders}</strong></article>
          <article><small>Chờ thanh toán</small><strong>{adminStats.awaitingPaymentOrders}</strong></article>
          <article><small>Đã từ chối</small><strong>{adminStats.rejectedOrders}</strong></article>
        </section>
        <div className="toolbar">
          <button className="primary" onClick={loadAdmin}>Làm mới</button>
          <input className="search-box" value={orderSearch} onChange={e=>setOrderSearch(e.target.value)} placeholder="Tìm mã đơn, UID, khách, email, server hoặc trạng thái"/>
        </div>
        <div className="orders">{filteredAdminOrders.map(o=><article className="order-row" key={o.id}>
          <div><b>{o.orderCode}</b><small>Khách: {o.customerName || 'Không rõ'} · {o.customerEmail || 'Không có email'}</small><small>UID {o.gameUid} · {o.server} · {o.package}</small><small>Mua lúc: {dateTime(o.createdAtUtc)}{o.completedAtUtc ? ` · Hoàn tất: ${dateTime(o.completedAtUtc)}` : ''}</small></div>
          <strong>{money(o.totalAmountVnd)}</strong><span className="status">{o.status}</span>
          <div className="order-actions">
            {o.status==='AwaitingPayment'&&<><button className="primary" onClick={()=>confirmPayment(o.id)}>Xác nhận đã nhận tiền</button><button className="danger-button" onClick={()=>rejectOrder(o.id)}>Từ chối</button></>}
            {o.status!=='Rejected'&&<label className="upload"><UploadCloud size={16}/> Gửi bill<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>uploadReceipt(o.id,e.target.files?.[0])}/></label>}
            <button className="danger-button" onClick={()=>deleteOrder(o)}>Xóa đơn</button>
          </div>
        </article>)}{filteredAdminOrders.length===0&&<p className="muted">Không tìm thấy đơn hàng phù hợp.</p>}</div>
      </>:<>
        <div className="toolbar"><input className="search-box" value={userSearch} onChange={e=>setUserSearch(e.target.value)} placeholder="Tìm tên, email hoặc loại tài khoản"/></div>
        <div className="admin-users">{filteredAdminUsers.map(account=><article className="admin-user-row" key={account.id}>
          <div><b>{account.displayName}</b><small>{account.email||'Không có email'} · {account.orderCount} đơn hàng · Tham gia {dateTime(account.createdAtUtc)}</small></div>
          <div className="order-actions"><span className="status">{account.isAdmin?'Admin':'Khách hàng'}</span>{!account.isAdmin&&<button className="danger-button" onClick={()=>deleteUser(account)}>Xóa tài khoản</button>}</div>
        </article>)}{filteredAdminUsers.length===0&&<p className="muted">Không tìm thấy tài khoản phù hợp.</p>}</div>
        <p className="muted">Xóa tài khoản sẽ xóa vĩnh viễn các đơn hàng và file bill của tài khoản đó. Tài khoản Admin không thể xóa tại đây.</p>
      </>}
    </main>}

    <footer id="contact">
      <div><b>Echoes Shop</b><small>Nạp Echoes · Chạm đam mê</small></div>
      <div>
        <b>Liên hệ hỗ trợ</b>
        <small><Facebook size={14}/> Theo dõi Echoes Shop</small>
        <small><Headphones size={14}/> Hỗ trợ khách hàng</small>
        <small><Mail size={14}/> <a href="mailto:nguyenminhhungrg@gmail.com">nguyenminhhungrg@gmail.com</a></small>
      </div>
      <div><b>Thông tin</b><small>Chính sách · Điều khoản · Bảo mật</small></div>
    </footer>
    {!ageConfirmed && <div className="age-gate-backdrop">
      <section className="age-gate" role="dialog" aria-modal="true" aria-labelledby="age-gate-title">
        <div className="age-gate-mark"><Crown size={25}/></div>
        <span className="age-gate-eyebrow">ECHOES SHOP · IDENTITY V</span>
        <h2 id="age-gate-title">{ageDeclined ? 'Không thể tiếp tục' : 'Hướng dẫn trước khi mua'}</h2>
        {ageDeclined
          ? <p>Trang nạp Echoes chỉ dành cho người xác nhận đã đủ 18 tuổi. Bạn vui lòng rời trang.</p>
          : <>
            <p className="age-gate-intro">Vui lòng đọc hướng dẫn xác minh tuổi trong Identity V trước khi tiếp tục đặt mua Echoes.</p>
            <ol className="purchase-guide">
              <li><b>iOS:</b> chuyển vùng App Store sang Nhật Bản.</li>
              <li><b>Android:</b> chuyển ngôn ngữ thiết bị sang tiếng Nhật.</li>
              <li>Mở Identity V và hoàn tất xác minh tuổi 18+ trong game.</li>
              <li>Quay lại shop, chọn gói và nhập UID để đặt hàng.</li>
            </ol>
            <p className="age-gate-note">Shop không thể tự kiểm tra trạng thái xác minh trong game.</p>
            <label className="age-check guide-read-check"><input type="checkbox" checked={purchaseGuideRead} onChange={event=>setPurchaseGuideRead(event.target.checked)}/> Tôi đã đọc hướng dẫn mua hàng ở trên.</label>
            <p className="age-gate-intro">Chỉ tiếp tục nếu bạn đã đủ 18 tuổi.</p>
            <label className="age-check"><input type="checkbox" checked={ageCheckbox} onChange={event=>setAgeCheckbox(event.target.checked)}/> Tôi xác nhận mình đã đủ 18 tuổi.</label>
            <button className="primary wide" disabled={!purchaseGuideRead || !ageCheckbox} onClick={confirmAge}>Xác nhận và tiếp tục</button>
            <button className="text-button" onClick={()=>setAgeDeclined(true)}>Tôi chưa đủ 18 tuổi</button>
          </>}
      </section>
    </div>}
  </div>
}
