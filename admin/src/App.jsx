import React, { useEffect, useState } from 'react';

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const money = (n) => 'AED ' + Number(n || 0).toLocaleString('en-AE', { maximumFractionDigits: 2 });
const STATUSES = ['pending','confirmed','processing','shipped','delivered','cancelled'];
const emptyProduct = { name:'', category:'Rings', collection:'', description:'', images:'', retailPrice:'', wholesalePrice:'', moq:2, stock:10, featured:false, active:true };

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
        images:String(productForm.images).split('\n').map(s=>s.trim()).filter(Boolean) };
      if (editingId) await call('/products/' + editingId, 'PUT', body);
      else await call('/products', 'POST', body);
      setMsg(editingId ? 'Product updated in app' : 'Product published to app');
      setProductForm(emptyProduct); setEditingId(null); loadAll();
    } catch (err) { setMsg(err.message); }
  };
  const editProduct = (p) => { setEditingId(p._id); setProductForm({ ...p, images:(p.images||[]).join('\n') }); window.scrollTo(0,0); };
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
        {msg && <p className="msg">{msg}</p>}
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
        {msg && <p className="msg">{msg}</p>}

        {tab === 'dashboard' && dashboard && <>
          <h1>Dashboard</h1>
          <div className="cards">
            <div className="card"><b>{dashboard.products}</b><span>Live products</span></div>
            <div className="card"><b>{dashboard.orders}</b><span>Orders ({dashboard.pending} pending)</span></div>
            <div className="card"><b>{money(dashboard.revenue)}</b><span>Revenue (excl. cancelled)</span></div>
            <div className="card"><b>{dashboard.wholesalers}</b><span>Wholesalers</span></div>
            <div className="card"><b>{dashboard.customers}</b><span>Customers</span></div>
          </div>
          <h2>Recent orders</h2>
          <OrderTable orders={dashboard.recentOrders} onStatus={setOrderStatus} />
        </>}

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
            <label className="wide">Image URLs (one per line)<textarea rows="3" value={productForm.images} onChange={e=>setProductForm({...productForm,images:e.target.value})} /></label>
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
            <label>Image URL<input value={catForm.image} onChange={e=>setCatForm({...catForm,image:e.target.value})} /></label>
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
