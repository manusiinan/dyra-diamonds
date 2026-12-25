import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip,
  RadialBarChart, RadialBar, PolarAngleAxis,
} from 'recharts';

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const money = (n) => 'AED ' + Number(n || 0).toLocaleString('en-AE', { maximumFractionDigits: 2 });
const STATUSES = ['pending','confirmed','processing','shipped','delivered','cancelled'];
const emptyProduct = { name:'', category:'Rings', collection:'', description:'', images:[], retailPrice:'', wholesalePrice:'', moq:2, stock:10, featured:false, active:true };

const compressImageFile = (file, maxDim = 1000, quality = 0.82) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });

export default function App() {
  const [token, setToken] = useState(localStorage.getItem('dyra_admin_token') || '');
  const [user, setUser] = useState(null);
  const [tab, setTab] = useState('dashboard');
  const [msg, setMsg] = useState('');
  const [loginForm, setLoginForm] = useState({ email:'admin@dyra.local', password:'' });
  const [dashboard, setDashboard] = useState(null);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [wholesalers, setWholesalers] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [orders, setOrders] = useState([]);
  const [productForm, setProductForm] = useState(emptyProduct);
  const [editingId, setEditingId] = useState(null);
  const [catForm, setCatForm] = useState({ name:'', image:'', sortOrder:0 });
  const [wsForm, setWsForm] = useState({ name:'', email:'', password:'', company:'', phone:'' });
  const [search, setSearch] = useState('');
  const [orderFilter, setOrderFilter] = useState('');
  const [reportRange, setReportRange] = useState('day'); // day | week | month
  const [reportMetric, setReportMetric] = useState('revenue'); // revenue | orders
  const [dashOrderFilter, setDashOrderFilter] = useState('');

  const call = async (path, method = 'GET', body) => {
    const r = await fetch(API + path, {
      method,
      headers: { 'Content-Type':'application/json', ...(token ? { Authorization:'Bearer ' + token } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(data.message || 'Request failed');
    return data;
  };

  const loadAll = async () => {
    try {
      const [d, p, c, w, cu, o] = await Promise.all([
        call('/admin/dashboard'), call('/products/admin/all'), call('/categories'),
        call('/admin/wholesalers'), call('/admin/customers'), call('/orders'),
      ]);
      setDashboard(d); setProducts(p); setCategories(c);
      setWholesalers(w); setCustomers(cu); setOrders(o);
    } catch (e) { setMsg(e.message); }
  };

  useEffect(() => {
    if (!token) return;
    call('/auth/me').then(u => {
      if (u.role !== 'admin') { setMsg('This login is not admin'); logout(); return; }
      setUser(u); loadAll();
    }).catch(() => logout());
    // eslint-disable-next-line
  }, [token]);

  const login = async (e) => {
    e.preventDefault();
    try {
      const d = await call('/auth/login', 'POST', loginForm);
      if (d.user.role !== 'admin') return setMsg('This login is not admin');
      localStorage.setItem('dyra_admin_token', d.token);
      setToken(d.token); setUser(d.user); setMsg('Welcome ' + d.user.name);
    } catch (err) { setMsg(err.message); }
  };
  const logout = () => { localStorage.removeItem('dyra_admin_token'); setToken(''); setUser(null); };

  const saveProduct = async (e) => {
    e.preventDefault();
    try {
      const body = { ...productForm,
        retailPrice:Number(productForm.retailPrice), wholesalePrice:Number(productForm.wholesalePrice),
        moq:Number(productForm.moq), stock:Number(productForm.stock),
        images: Array.isArray(productForm.images) ? productForm.images.filter(Boolean) : [] };
      if (editingId) await call('/products/' + editingId, 'PUT', body);
      else await call('/products', 'POST', body);
      setMsg(editingId ? 'Product updated in app' : 'Product published to app');
      setProductForm(emptyProduct); setEditingId(null); loadAll();
    } catch (err) { setMsg(err.message); }
  };
  const editProduct = (p) => { setEditingId(p._id); setProductForm({ ...p, images: Array.isArray(p.images) ? p.images : [] }); window.scrollTo(0,0); };
  const handleProductImages = async (files) => {
    const list = Array.from(files || []).filter(f => f.type.startsWith('image/'));
    if (!list.length) return;
    try {
      const encoded = await Promise.all(list.map(f => compressImageFile(f)));
      setProductForm(prev => ({ ...prev, images: [...(Array.isArray(prev.images) ? prev.images : []), ...encoded] }));
    } catch (err) { setMsg(err.message); }
  };
  const removeProductImage = (idx) => {
    setProductForm(prev => ({ ...prev, images: prev.images.filter((_, i) => i !== idx) }));
  };
  const makeMainImage = (idx) => {
    setProductForm(prev => {
      const arr = [...prev.images];
      const [picked] = arr.splice(idx, 1);
      return { ...prev, images: [picked, ...arr] };
    });
  };
  const handleCategoryImage = async (file) => {
    if (!file || !file.type.startsWith('image/')) return;
    try {
      const dataUrl = await compressImageFile(file, 600, 0.82);
      setCatForm(prev => ({ ...prev, image: dataUrl }));
    } catch (err) { setMsg(err.message); }
  };
  const deleteProduct = async (p) => {
    if (!confirm('Hide "' + p.name + '" from the app?')) return;
    await call('/products/' + p._id, 'DELETE'); setMsg('Product hidden'); loadAll();
  };

  const saveCategory = async (e) => {
    e.preventDefault();
    try { await call('/categories', 'POST', catForm); setCatForm({name:'',image:'',sortOrder:0}); setMsg('Category added'); loadAll(); }
    catch (err) { setMsg(err.message); }
  };
  const deleteCategory = async (c) => {
    if (!confirm('Delete category ' + c.name + '? Products keep their category name.')) return;
    await call('/categories/' + c._id, 'DELETE'); loadAll();
  };

  const createWholesaler = async (e) => {
    e.preventDefault();
    try {
      await call('/admin/wholesalers', 'POST', wsForm);
      setMsg('Wholesaler login created. Share email + temporary password with them securely.');
      setWsForm({ name:'', email:'', password:'', company:'', phone:'' }); loadAll();
    } catch (err) { setMsg(err.message); }
  };
  const toggleWholesaler = async (w) => {
    await call('/admin/wholesalers/' + w.id, 'PUT', { active: !w.active }); loadAll();
  };

  const setOrderStatus = async (order, status) => {
    try { await call('/orders/' + order._id + '/status', 'PUT', { status }); setMsg('Order ' + order.orderNumber + ' -> ' + status); loadAll(); }
    catch (err) { setMsg(err.message); }
  };

  if (!token || !user) return (
    <div className="loginWrap">
      <form className="loginCard" onSubmit={login}>
        <img src="/dyra-logo-purple.png" alt="Dyra Diamonds" className="logoImg" />
        <div className="sub">ADMIN PANEL</div>
        <h1>Admin Login</h1>
        <label>Email<input value={loginForm.email} onChange={e=>setLoginForm({...loginForm,email:e.target.value})} required /></label>
        <label>Password<input type="password" value={loginForm.password} onChange={e=>setLoginForm({...loginForm,password:e.target.value})} required /></label>
        <button className="gold">Login</button>
        <p className="hint">Seed login: admin@dyra.local / admin123 — change before going live.</p>
      </form>
    </div>
  );

  const shownProducts = products.filter(p => p.name.toLowerCase().includes(search.toLowerCase()));
  const shownOrders = orders.filter(o => !orderFilter || o.status === orderFilter);

  return (
    <div className="layout">
      <aside>
        <img src="/dyra-logo-white.png" alt="Dyra Diamonds" className="sideLogo" />
        <div className="sub">ADMIN PANEL</div>
        {['dashboard','products','categories','wholesalers','orders','customers','settings'].map(t =>
          <button key={t} className={tab===t?'nav active':'nav'} onClick={()=>setTab(t)}>{t[0].toUpperCase()+t.slice(1)}</button>)}
        <button className="nav" onClick={logout}>Logout ({user.name})</button>
      </aside>
      <main>
        {tab === 'dashboard' && dashboard && (
          <DashboardView
            dashboard={dashboard}
            orders={orders}
            products={products}
            customers={customers}
            wholesalers={wholesalers}
            reportRange={reportRange}
            setReportRange={setReportRange}
            reportMetric={reportMetric}
            setReportMetric={setReportMetric}
            dashOrderFilter={dashOrderFilter}
            setDashOrderFilter={setDashOrderFilter}
            onStatus={setOrderStatus}
            onEditProduct={(p) => { setTab('products'); editProduct(p); }}
            onGoTab={(t) => setTab(t)}
          />
        )}

        {tab === 'products' && <>
          <h1>{editingId ? 'Edit Product' : 'Add Product to App'}</h1>
          <form className="form" onSubmit={saveProduct}>
            <label>Name<input value={productForm.name} onChange={e=>setProductForm({...productForm,name:e.target.value})} required /></label>
            <label>Category<select value={productForm.category} onChange={e=>setProductForm({...productForm,category:e.target.value})}>
              {categories.map(c=><option key={c._id||c.name} value={c.name}>{c.name}</option>)}
            </select></label>
            <label>Collection<input value={productForm.collection||''} onChange={e=>setProductForm({...productForm,collection:e.target.value})} /></label>
            <label>Retail price AED<input type="number" step="0.01" value={productForm.retailPrice} onChange={e=>setProductForm({...productForm,retailPrice:e.target.value})} required /></label>
            <label>Wholesale price AED<input type="number" step="0.01" value={productForm.wholesalePrice} onChange={e=>setProductForm({...productForm,wholesalePrice:e.target.value})} required /></label>
            <label>MOQ (wholesale)<input type="number" value={productForm.moq} onChange={e=>setProductForm({...productForm,moq:e.target.value})} /></label>
            <label>Stock<input type="number" value={productForm.stock} onChange={e=>setProductForm({...productForm,stock:e.target.value})} /></label>
            <div className="wide">
              <label>Product Images</label>
              <label
                className="dropzone"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => { e.preventDefault(); handleProductImages(e.dataTransfer.files); }}
              >
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  style={{ display: 'none' }}
                  onChange={(e) => { handleProductImages(e.target.files); e.target.value = ''; }}
                />
                <div className="dropzoneTitle">+ Click to choose photos or drag & drop here</div>
                <div className="dropzoneSub">Supports JPG, PNG, WebP · Auto-optimized for app & web</div>
              </label>
              {Array.isArray(productForm.images) && productForm.images.length > 0 && (
                <div className="previewGrid">
                  {productForm.images.map((src, idx) => (
                    <div className="previewTile" key={idx}>
                      <img src={src} alt="" />
                      <button type="button" className="previewRemove" onClick={() => removeProductImage(idx)} title="Remove">×</button>
                      {idx === 0 ? (
                        <span className="previewMain">MAIN</span>
                      ) : (
                        <button type="button" className="previewSetMain" onClick={() => makeMainImage(idx)}>Set main</button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
            <label className="wide">Description<textarea rows="3" value={productForm.description||''} onChange={e=>setProductForm({...productForm,description:e.target.value})} /></label>
            <label className="check"><input type="checkbox" checked={!!productForm.featured} onChange={e=>setProductForm({...productForm,featured:e.target.checked})} /> Featured</label>
            <label className="check"><input type="checkbox" checked={productForm.active!==false} onChange={e=>setProductForm({...productForm,active:e.target.checked})} /> Live in app</label>
            <div className="wide"><button className="gold">{editingId?'Save changes':'Publish to App'}</button>
            {editingId && <button type="button" onClick={()=>{setEditingId(null);setProductForm(emptyProduct);}}>Cancel edit</button>}</div>
          </form>
          <h2>Products ({shownProducts.length})</h2>
          <input className="search" placeholder="Search products..." value={search} onChange={e=>setSearch(e.target.value)} />
          <table><thead><tr><th></th><th>Name</th><th>Category</th><th>Retail</th><th>Wholesale</th><th>MOQ</th><th>Stock</th><th>Live</th><th></th></tr></thead>
          <tbody>{shownProducts.map(p=>(
            <tr key={p._id}>
              <td>{p.images?.[0] && <img className="thumb" src={p.images[0]} alt="" />}</td>
              <td>{p.name}</td><td>{p.category}</td><td>{money(p.retailPrice)}</td>
              <td>{money(p.wholesalePrice)}</td><td>{p.moq}</td><td>{p.stock}</td>
              <td>{p.active?'Yes':'Hidden'}</td>
              <td><button onClick={()=>editProduct(p)}>Edit</button> <button onClick={()=>deleteProduct(p)}>Hide</button></td>
            </tr>))}</tbody></table>
        </>}

        {tab === 'categories' && <>
          <h1>Categories</h1>
          <form className="form" onSubmit={saveCategory}>
            <label>Name<input value={catForm.name} onChange={e=>setCatForm({...catForm,name:e.target.value})} required /></label>
            <div>
              <label>Category Image</label>
              <label className="dropzone" style={{ padding: '12px' }}>
                <input
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={(e) => { handleCategoryImage(e.target.files?.[0]); e.target.value = ''; }}
                />
                <div className="dropzoneTitle">{catForm.image ? 'Change Image' : '+ Upload Image'}</div>
              </label>
              {catForm.image && (
                <div className="previewGrid">
                  <div className="previewTile" style={{ width: 64, height: 64 }}>
                    <img src={catForm.image} alt="" />
                    <button type="button" className="previewRemove" onClick={() => setCatForm({ ...catForm, image: '' })}>×</button>
                  </div>
                </div>
              )}
            </div>
            <label>Sort order<input type="number" value={catForm.sortOrder} onChange={e=>setCatForm({...catForm,sortOrder:Number(e.target.value)})} /></label>
            <div><button className="gold">Add Category</button></div>
          </form>
          <table><thead><tr><th>Name</th><th>Sort</th><th></th></tr></thead>
          <tbody>{categories.map(c=>(
            <tr key={c._id}><td>{c.name}</td><td>{c.sortOrder}</td>
            <td><button onClick={()=>deleteCategory(c)}>Delete</button></td></tr>))}</tbody></table>
        </>}

        {tab === 'wholesalers' && <>
          <h1>Create Wholesaler Login</h1>
          <p className="hint">Wholesalers cannot sign up themselves. Create the login here and share it securely.</p>
          <form className="form" onSubmit={createWholesaler}>
            <label>Name<input value={wsForm.name} onChange={e=>setWsForm({...wsForm,name:e.target.value})} required /></label>
            <label>Company<input value={wsForm.company} onChange={e=>setWsForm({...wsForm,company:e.target.value})} /></label>
            <label>Email<input value={wsForm.email} onChange={e=>setWsForm({...wsForm,email:e.target.value})} required /></label>
            <label>Phone<input value={wsForm.phone} onChange={e=>setWsForm({...wsForm,phone:e.target.value})} /></label>
            <label>Temporary password<input value={wsForm.password} onChange={e=>setWsForm({...wsForm,password:e.target.value})} required /></label>
            <div><button className="gold">Create Wholesaler</button></div>
          </form>
          <h2>Wholesalers ({wholesalers.length})</h2>
          <table><thead><tr><th>Name</th><th>Company</th><th>Email</th><th>Phone</th><th>Active</th><th></th></tr></thead>
          <tbody>{wholesalers.map(w=>(
            <tr key={w.id}><td>{w.name}</td><td>{w.company}</td><td>{w.email}</td><td>{w.phone}</td>
            <td>{w.active?'Yes':'No'}</td>
            <td><button onClick={()=>toggleWholesaler(w)}>{w.active?'Deactivate':'Activate'}</button></td></tr>))}</tbody></table>
        </>}

        {tab === 'orders' && <>
          <h1>Orders</h1>
          <select value={orderFilter} onChange={e=>setOrderFilter(e.target.value)}>
            <option value="">All statuses</option>
            {STATUSES.map(s=><option key={s} value={s}>{s}</option>)}
          </select>
          <OrderTable orders={shownOrders} onStatus={setOrderStatus} detailed />
        </>}

        {tab === 'customers' && <>
          <h1>Customers ({customers.length})</h1>
          <table><thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Emirate</th></tr></thead>
          <tbody>{customers.map(c=>(
            <tr key={c.id}><td>{c.name}</td><td>{c.email}</td><td>{c.phone}</td><td>{c.emirate}</td></tr>))}</tbody></table>
        </>}

        {tab === 'settings' && <>
          <h1>Settings</h1>
          <div className="panel">
            <p><b>Delivery:</b> UAE only, AED 30, free above AED 1,000 (server-calculated).</p>
            <p><b>Payment:</b> Cash on Delivery is live. Online card payment is a placeholder —
            gateway (Stripe UAE / Telr / Network International) is connected last,
            after client trade licence + bank approval. No card details are taken now.</p>
            <p><b>Wholesale:</b> default wholesale price = 25% less than retail, editable per product.
            Wholesale prices are never sent to guests or customers.</p>
            <p><b>Website:</b> current Shopify website stays separate and untouched.</p>
            <p><b>API:</b> {API}</p>
          </div>
        </>}
      </main>
    </div>
  );
}

function buildReportBuckets(orders, range) {
  const now = new Date();
  const buckets = [];
  const keyOf = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

  if (range === 'day') {
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - i);
      const label = i === 0 ? 'Today' : d.toLocaleDateString('en-AE', { weekday: 'short', day: 'numeric' });
      buckets.push({ key: keyOf(d), label, start: d.getTime(), end: d.getTime() + 86400000, orders: 0, revenue: 0, retailRev: 0, wholesaleRev: 0, retailOrd: 0, wholesaleOrd: 0 });
    }
  } else if (range === 'week') {
    for (let i = 7; i >= 0; i--) {
      const start = new Date(now);
      start.setHours(0, 0, 0, 0);
      const day = start.getDay();
      start.setDate(start.getDate() - day - i * 7);
      const end = new Date(start.getTime() + 7 * 86400000);
      const label = start.toLocaleDateString('en-AE', { day: 'numeric', month: 'short' });
      buckets.push({ key: `w-${i}`, label, start: start.getTime(), end: end.getTime(), orders: 0, revenue: 0, retailRev: 0, wholesaleRev: 0, retailOrd: 0, wholesaleOrd: 0 });
    }
  } else {
    for (let i = 5; i >= 0; i--) {
      const start = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const end = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
      const label = start.toLocaleDateString('en-AE', { month: 'short' });
      buckets.push({ key: `m-${i}`, label, start: start.getTime(), end: end.getTime(), orders: 0, revenue: 0, retailRev: 0, wholesaleRev: 0, retailOrd: 0, wholesaleOrd: 0 });
    }
  }

  for (const o of orders) {
    const t = new Date(o.createdAt).getTime();
    const b = buckets.find((x) => t >= x.start && t < x.end);
    if (!b) continue;
    const isWs = o.customerType === 'wholesaler';
    b.orders += 1;
    if (isWs) b.wholesaleOrd += 1;
    else b.retailOrd += 1;
    if (o.status !== 'cancelled') {
      const amt = Number(o.total || 0);
      b.revenue += amt;
      if (isWs) b.wholesaleRev += amt;
      else b.retailRev += amt;
    }
  }
  return buckets;
}

function DualBarTooltip({ active, payload, label, metric }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div style={{
      background: '#191229', color: '#fff', padding: '11px 14px',
      borderRadius: 12, boxShadow: '0 10px 24px rgba(17,10,40,0.28)',
      fontFamily: 'Red Hat Text, sans-serif', fontSize: 12, minWidth: 165,
    }}>
      <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.65)', fontWeight: 600, marginBottom: 6 }}>{label}</div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 14, marginBottom: 3 }}>
        <span style={{ color: '#C9B8F0' }}>● Retail</span>
        <b>{metric === 'revenue' ? money(d.retailRev) : `${d.retailOrd} orders`}</b>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 14 }}>
        <span style={{ color: '#E2D8FA' }}>● Wholesale</span>
        <b>{metric === 'revenue' ? money(d.wholesaleRev) : `${d.wholesaleOrd} orders`}</b>
      </div>
    </div>
  );
}

function DualAnalyticsGraphs({ buckets, reportRange, setReportRange, reportMetric, setReportMetric, orders }) {
  const fmtTick = (v) => reportMetric === 'revenue'
    ? (v === 0 ? '0' : v >= 1000 ? `${(v / 1000).toFixed(v % 1000 === 0 ? 0 : 1)}k` : String(v))
    : String(v).padStart(2, '0');

  const keyA = reportMetric === 'revenue' ? 'retailRev' : 'retailOrd';
  const keyB = reportMetric === 'revenue' ? 'wholesaleRev' : 'wholesaleOrd';

  // Concentric radial ring data (Order Overview)
  const countOf = (st) => orders.filter((o) => o.status === st).length;
  const totalOrd = Math.max(1, orders.length);
  const ringDefs = [
    { name: 'Pending', value: countOf('pending'), fill: '#D5C8F2' },
    { name: 'Processing', value: countOf('processing') + countOf('confirmed'), fill: '#9C86D4' },
    { name: 'Shipped', value: countOf('shipped'), fill: '#6748B5' },
    { name: 'Delivered', value: countOf('delivered'), fill: '#38207C' },
  ];
  const radialMax = Math.max(1, ...ringDefs.map((r) => r.value)) * 1.15;
  const legendTopDown = [...ringDefs].reverse();

  return (
    <div className="dualGraphRow">
      {/* Left Card: Paired Pill Bar Chart */}
      <div className="graphCard">
        <div className="graphHead">
          <div>
            <h2>Sales Breakdown</h2>
            <div className="reportHeadSub">Retail vs Wholesale · {reportRange === 'day' ? 'Last 7 days' : reportRange === 'week' ? 'Last 8 weeks' : 'Last 6 months'}</div>
          </div>
          <div className="legendPills">
            <span className="legendChip"><span className="legendDot" style={{ background: '#38207C' }} />Retail</span>
            <span className="legendChip"><span className="legendDot" style={{ background: '#9C86D4' }} />Wholesale</span>
          </div>
        </div>
        <div className="segRow" style={{ marginBottom: 14 }}>
          <div className="segGroup">
            {[['day', 'Day'], ['week', 'Week'], ['month', 'Month']].map(([k, lbl]) => (
              <button key={k} className={reportRange === k ? 'segBtn on' : 'segBtn'} onClick={() => setReportRange(k)}>{lbl}</button>
            ))}
          </div>
          <div className="segGroup">
            {[['revenue', 'Revenue'], ['orders', 'Orders']].map(([k, lbl]) => (
              <button key={k} className={reportMetric === k ? 'segBtn on' : 'segBtn'} onClick={() => setReportMetric(k)}>{lbl}</button>
            ))}
          </div>
        </div>
        <div style={{ width: '100%', height: 240 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={buckets} margin={{ top: 8, right: 8, left: 0, bottom: 2 }} barGap={5}>
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#6E6A75', fontSize: 12, fontFamily: 'Red Hat Text, sans-serif' }}
                dy={8}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tickFormatter={fmtTick}
                tick={{ fill: '#8B8696', fontSize: 11.5, fontFamily: 'Red Hat Text, sans-serif' }}
                width={44}
                allowDecimals={false}
              />
              <Tooltip
                content={<DualBarTooltip metric={reportMetric} />}
                cursor={{ fill: 'rgba(56, 32, 124, 0.04)', radius: 8 }}
              />
              <Bar dataKey={keyA} fill="#38207C" barSize={10} radius={[99, 99, 99, 99]} />
              <Bar dataKey={keyB} fill="#9C86D4" barSize={10} radius={[99, 99, 99, 99]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Right Card: Concentric Radial Ring Chart */}
      <div className="graphCard">
        <div className="graphHead" style={{ marginBottom: 8 }}>
          <div>
            <h2>Order Overview</h2>
            <div className="reportHeadSub">Status distribution across {orders.length} total orders</div>
          </div>
        </div>
        <div className="radialLayout">
          <div className="radialLegend">
            {legendTopDown.map((r) => (
              <div className="radialChip" key={r.name}>
                <span className="radialChipLeft">
                  <span className="legendDot" style={{ background: r.fill }} />
                  {r.name}
                </span>
                <b>{r.value}</b>
              </div>
            ))}
          </div>
          <div className="radialChartBox">
            <ResponsiveContainer width="100%" height="100%">
              <RadialBarChart
                cx="50%"
                cy="50%"
                innerRadius="34%"
                outerRadius="96%"
                barSize={12}
                data={ringDefs}
                startAngle={90}
                endAngle={-210}
              >
                <PolarAngleAxis type="number" domain={[0, radialMax]} tick={false} />
                <RadialBar
                  background={{ fill: '#F3F1F7' }}
                  dataKey="value"
                  cornerRadius={99}
                />
                <Tooltip
                  formatter={(v, _name, item) => [`${v} orders (${Math.round((v / totalOrd) * 100)}%)`, item.payload.name]}
                  contentStyle={{
                    background: '#191229', color: '#fff', border: 'none',
                    borderRadius: 10, fontSize: 12, fontFamily: 'Red Hat Text, sans-serif',
                  }}
                  itemStyle={{ color: '#fff' }}
                />
              </RadialBarChart>
            </ResponsiveContainer>
            <div className="radialCenter">
              <b>{orders.length}</b>
              <span>Orders</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function DashboardView({
  dashboard, orders, products, customers, wholesalers,
  reportRange, setReportRange, reportMetric, setReportMetric,
  dashOrderFilter, setDashOrderFilter, onStatus, onEditProduct, onGoTab,
}) {
  const buckets = buildReportBuckets(orders, reportRange);
  const totalOrders = buckets.reduce((s, b) => s + b.orders, 0);
  const totalRevenue = buckets.reduce((s, b) => s + b.revenue, 0);
  const avgOrder = totalOrders ? totalRevenue / totalOrders : 0;
  const peakBucket = buckets.reduce((best, b) => {
    const bv = reportMetric === 'revenue' ? b.revenue : b.orders;
    const bestV = reportMetric === 'revenue' ? best.revenue : best.orders;
    return bv > bestV ? b : best;
  }, buckets[0] || { label: '-', revenue: 0, orders: 0 });

  const fmtTick = (v) => reportMetric === 'revenue'
    ? (v === 0 ? '0' : v >= 1000 ? `${(v / 1000).toFixed(v % 1000 === 0 ? 0 : 1)}k` : String(v))
    : String(v);

  const statusCounts = STATUSES.reduce((acc, st) => {
    acc[st] = orders.filter((o) => o.status === st).length;
    return acc;
  }, {});
  const statusMax = Math.max(1, ...Object.values(statusCounts));

  const attentionProducts = products.filter((p) => !p.active || p.retailPrice <= 0 || p.stock <= 5);
  const soldMap = {};
  for (const o of orders) {
    if (o.status === 'cancelled') continue;
    for (const item of o.items || []) {
      const k = item.name;
      if (!soldMap[k]) soldMap[k] = { name: item.name, qty: 0, revenue: 0, image: item.image };
      soldMap[k].qty += Number(item.qty || 0);
      soldMap[k].revenue += Number(item.price || 0) * Number(item.qty || 0);
    }
  }
  const topSold = Object.values(soldMap).sort((a, b) => b.qty - a.qty).slice(0, 5);
  const fallbackTop = [...products].filter((p) => p.active).sort((a, b) => b.retailPrice - a.retailPrice).slice(0, 5);

  const filteredOrders = orders.filter((o) => !dashOrderFilter || o.status === dashOrderFilter).slice(0, 12);
  const recentPeople = [
    ...wholesalers.map((w) => ({ ...w, role: 'wholesaler' })),
    ...customers.map((c) => ({ ...c, role: 'customer' })),
  ].slice(0, 6);

  return (
    <>
      <h1>Dashboard</h1>
      <div className="cards">
        <div className="card"><b>{dashboard.products}</b><span>Live products</span></div>
        <div className="card"><b>{dashboard.orders}</b><span>Orders ({dashboard.pending} pending)</span></div>
        <div className="card"><b>{money(dashboard.revenue)}</b><span>Revenue (excl. cancelled)</span></div>
        <div className="card"><b>{dashboard.wholesalers}</b><span>Wholesalers</span></div>
        <div className="card"><b>{dashboard.customers}</b><span>Customers</span></div>
      </div>

      {/* Side-by-Side 2-Graph Analytics Row (Pill Bars + Concentric Radial Rings) */}
      <DualAnalyticsGraphs
        buckets={buckets}
        reportRange={reportRange}
        setReportRange={setReportRange}
        reportMetric={reportMetric}
        setReportMetric={setReportMetric}
        orders={orders}
      />

      {/* Required Lists Row */}
      <div className="dashGrid">
        <div className="listCard">
          <h2>Order Status Breakdown</h2>
          <div className="statusRow">
            {STATUSES.map((st) => {
              const count = statusCounts[st];
              const pct = count ? Math.max(6, Math.round((count / statusMax) * 100)) : 0;
              return (
                <div className="statusLine" key={st}>
                  <span className="statusName">{st}</span>
                  <div className="statusTrack"><div className="statusFill" style={{ width: `${pct}%` }} /></div>
                  <span className="statusCount">{count}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="listCard">
          <div className="reportHead" style={{ marginBottom: 8 }}>
            <h2 style={{ margin: 0 }}>Low Stock & Hidden ({attentionProducts.length})</h2>
            <button onClick={() => onGoTab('products')}>Manage</button>
          </div>
          {!attentionProducts.length ? (
            <p className="hint">All products are priced, live, and well stocked.</p>
          ) : attentionProducts.slice(0, 5).map((p) => (
            <div className="miniItem" key={p._id}>
              {p.images?.[0] && <img className="thumb" src={p.images[0]} alt="" />}
              <div className="miniMeta">
                <b>{p.name}</b>
                <small>{p.category} · {money(p.retailPrice)}</small>
              </div>
              <span className={!p.active || p.retailPrice <= 0 ? 'pill warn' : 'pill'}>
                {!p.active ? 'Hidden' : p.retailPrice <= 0 ? 'No price' : `Stock ${p.stock}`}
              </span>
              <button onClick={() => onEditProduct(p)}>Edit</button>
            </div>
          ))}
        </div>
      </div>

      <div className="dashGrid">
        <div className="listCard">
          <h2>{topSold.length ? 'Top Selling Pieces' : 'Top Catalog Pieces'}</h2>
          {(topSold.length ? topSold : fallbackTop).map((item, idx) => (
            <div className="miniItem" key={item._id || item.name || idx}>
              {(item.image || item.images?.[0]) && <img className="thumb" src={item.image || item.images[0]} alt="" />}
              <div className="miniMeta">
                <b>{item.name}</b>
                <small>{topSold.length ? `${item.qty} sold` : `${item.category} · Stock ${item.stock}`}</small>
              </div>
              <span className="pill ok">{topSold.length ? money(item.revenue) : money(item.retailPrice)}</span>
            </div>
          ))}
        </div>

        <div className="listCard">
          <div className="reportHead" style={{ marginBottom: 8 }}>
            <h2 style={{ margin: 0 }}>Accounts ({customers.length + wholesalers.length})</h2>
            <button onClick={() => onGoTab('customers')}>View All</button>
          </div>
          {!recentPeople.length ? (
            <p className="hint">No customer or wholesaler accounts yet.</p>
          ) : recentPeople.map((u) => (
            <div className="miniItem" key={u.id}>
              <div className="miniMeta">
                <b>{u.name}{u.company ? ` · ${u.company}` : ''}</b>
                <small>{u.email}{u.phone ? ` · ${u.phone}` : ''}</small>
              </div>
              <span className="pill">{u.role}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Filterable Order List */}
      <div className="reportHead" style={{ marginTop: 26, marginBottom: 6 }}>
        <h2>Orders List ({filteredOrders.length})</h2>
        <div className="segRow">
          <select value={dashOrderFilter} onChange={(e) => setDashOrderFilter(e.target.value)} style={{ width: 'auto', minWidth: 160, marginTop: 0 }}>
            <option value="">All statuses</option>
            {STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
          </select>
          <button onClick={() => onGoTab('orders')}>Full Orders Page</button>
        </div>
      </div>
      <OrderTable orders={filteredOrders} onStatus={onStatus} detailed />
    </>
  );
}

function OrderTable({ orders, onStatus, detailed }) {
  if (!orders?.length) return <p className="hint">No orders yet.</p>;
  return (
    <table><thead><tr><th>Order</th><th>Customer</th><th>Items</th><th>Total</th><th>Payment</th><th>Status</th></tr></thead>
    <tbody>{orders.map(o=>(
      <tr key={o._id}>
        <td>{o.orderNumber}<br/><small>{new Date(o.createdAt).toLocaleString()}</small></td>
        <td>{o.customer?.name} ({o.customerType})<br/><small>{o.customer?.phone}<br/>{o.customer?.address}, {o.customer?.emirate}</small></td>
        <td>{o.items.map((i,idx)=><div key={idx}>{i.qty} × {i.name}</div>)}
          {detailed && <small>Subtotal {money(o.subtotal)} · Delivery {money(o.deliveryFee)}</small>}</td>
        <td>{money(o.total)}</td>
        <td>{o.paymentMethod.toUpperCase()}<br/><small>{o.paymentStatus}</small></td>
        <td><select value={o.status} onChange={e=>onStatus(o, e.target.value)}>
          {STATUSES.map(s=><option key={s} value={s}>{s}</option>)}
        </select></td>
      </tr>))}</tbody></table>
  );
}
