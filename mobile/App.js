import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View, Text, Image, ScrollView, TextInput, TouchableOpacity,
  StyleSheet, Alert, ActivityIndicator, SafeAreaView, Platform, StatusBar, Animated,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { FALLBACK_PRODUCTS } from './src/fallbackProducts';

const IS_NARROW_WEB = Platform.OS === 'web' && typeof window !== 'undefined' && window.innerWidth < 520;
const IS_LOCAL_WEB = Platform.OS === 'web' && typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
const API = Platform.OS === 'web'
  ? (IS_LOCAL_WEB ? 'http://localhost:5001/api' : (process.env.EXPO_PUBLIC_API_URL && !process.env.EXPO_PUBLIC_API_URL.includes('192.168.') ? process.env.EXPO_PUBLIC_API_URL : ''))
  : (process.env.EXPO_PUBLIC_API_URL || 'http://localhost:5001/api');

// Inject real Dyra website Google Fonts (Newsreader + Red Hat Text) on web
if (Platform.OS === 'web' && typeof document !== 'undefined') {
  const id = 'dyra-google-fonts';
  if (!document.getElementById(id)) {
    const link = document.createElement('link');
    link.id = id;
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;0,6..72,600;1,6..72,400&family=Red+Hat+Text:wght@400;500;600;700&display=swap';
    document.head.appendChild(link);
  }
}

const FONT_SERIF = Platform.OS === 'web' ? '"Newsreader", Georgia, serif' : (Platform.OS === 'ios' ? 'Georgia' : 'serif');
const FONT_SANS = Platform.OS === 'web' ? '"Red Hat Text", -apple-system, BlinkMacSystemFont, sans-serif' : undefined;

// Brand assets & palette matched to https://dyrajewellery.myshopify.com/
const LOGO_PURPLE = require('./assets/dyra-logo-purple.png');
const LOGO_WHITE = require('./assets/dyra-logo-white.png');

const BG = '#FFFFFF';
const SURFACE = '#F6F5F2';
const STONE = '#ECE9E4';
const OUTER_BG = '#EAE6F2';
const INK = '#111014';
const BRAND = '#38207C';
const BRAND_DEEP = '#2B1663';
const LAVENDER = '#7C6DA8';
const LAVENDER_SOFT = '#F2EEF9';
const MUTED = '#6E6A75';
const LINE = '#EBE8E2';
const WHITE = '#FFFFFF';

const TILE_TINTS = ['#F4F0EA', '#F2EEF9', '#F5F4F1', '#EFECE7'];

const CATEGORY_ARTWORK = {
  Rings: 'https://cdn.shopify.com/s/files/1/0871/2516/4321/collections/rings.png?v=1776946774',
  Pendants: 'https://cdn.shopify.com/s/files/1/0871/2516/4321/collections/necklace.png?v=1776946749',
  Necklace: 'https://cdn.shopify.com/s/files/1/0871/2516/4321/collections/necklace.png?v=1776946749',
  Earrings: 'https://cdn.shopify.com/s/files/1/0871/2516/4321/collections/earrings.png?v=1776946797',
  Bracelets: 'https://cdn.shopify.com/s/files/1/0871/2516/4321/collections/bracelet.png?v=1776946725',
  Bracelet: 'https://cdn.shopify.com/s/files/1/0871/2516/4321/collections/bracelet.png?v=1776946725',
};

const SITE_IMAGES = {
  hero: 'https://dyrajewellery.myshopify.com/cdn/shop/files/high-jewellery.jpg?v=1776944076&width=1500',
  bridal: 'https://dyrajewellery.myshopify.com/cdn/shop/files/bride-collections.jpg',
  luxe: 'https://dyrajewellery.myshopify.com/cdn/shop/files/9to5luxe.jpg?v=1777010872&width=1500',
  rizz: 'https://dyrajewellery.myshopify.com/cdn/shop/files/rizz.jpg?v=1777010871&width=1500',
};

const HERO_SLIDES = [
  {
    id: 'signature',
    badge: 'SIGNATURE COLLECTION',
    title: 'Rare. Classy.\nExclusive.',
    subtitle: 'Natural diamond jewellery designed in Dubai, crafted to last.',
    cta: 'Explore Collection',
    image: SITE_IMAGES.hero,
    category: 'All',
  },
  {
    id: 'bridal',
    badge: 'BRIDAL EDIT',
    title: 'For the Day You\nRemember Forever',
    subtitle: 'Timeless solitaire & multi-stone diamond rings.',
    cta: 'Shop Rings',
    image: SITE_IMAGES.bridal,
    category: 'Rings',
  },
  {
    id: 'luxe',
    badge: 'COMING SOON',
    title: 'The 9 to 5\nLuxe Edit',
    subtitle: 'Refined everyday brilliance for modern elegance.',
    cta: 'Discover All',
    image: SITE_IMAGES.luxe,
    category: 'All',
  },
];

const money = (n) => 'AED ' + Number(n || 0).toLocaleString('en-AE', { maximumFractionDigits: 2 });
const EMIRATES = ['Dubai', 'Abu Dhabi', 'Sharjah', 'Ajman', 'Ras Al Khaimah', 'Fujairah', 'Umm Al Quwain'];

const CartIcon = ({ color = INK, size = 19 }) => (
  <Ionicons name="cart-outline" size={size} color={color} />
);

const chunkPairs = (arr) => {
  const rows = [];
  for (let i = 0; i < arr.length; i += 2) rows.push(arr.slice(i, i + 2));
  return rows;
};

export default function App() {
  const [tab, setTab] = useState('home'); // home | shop | wishlist | cart | account
  const [screen, setScreen] = useState(null); // product | checkout | orders | auth
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState(['All', 'Rings', 'Pendants', 'Earrings', 'Bracelets']);
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);
  const [cart, setCart] = useState([]);
  const [wishlist, setWishlist] = useState([]);
  const [token, setToken] = useState('');
  const [user, setUser] = useState(null);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [authMode, setAuthMode] = useState('login');
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '', phone: '' });
  const [checkout, setCheckout] = useState({
    name: '', email: '', phone: '', address: '', emirate: 'Dubai', notes: '', paymentMethod: 'cod',
  });
  const [slideIdx, setSlideIdx] = useState(0);
  const [toast, setToast] = useState('');
  const [wsTab, setWsTab] = useState('rates'); // rates | orders
  const [wsSearch, setWsSearch] = useState('');
  const [stockDraft, setStockDraft] = useState({});
  const [stockBusyId, setStockBusyId] = useState('');
  const [tabBarShown, setTabBarShown] = useState(true);
  const toastTimer = useRef(null);
  const lastScrollY = useRef(0);
  const tabBarShownRef = useRef(true);
  const tabAnim = useRef(new Animated.Value(1)).current;

  const setTabBarVisible = (show) => {
    if (tabBarShownRef.current === show) return;
    tabBarShownRef.current = show;
    setTabBarShown(show);
    Animated.timing(tabAnim, {
      toValue: show ? 1 : 0,
      duration: 220,
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  };

  const handleScroll = (e) => {
    const y = e?.nativeEvent?.contentOffset?.y ?? 0;
    const diff = y - lastScrollY.current;
    if (y <= 12) {
      setTabBarVisible(true);
    } else if (diff > 10) {
      setTabBarVisible(false);
    } else if (diff < -10) {
      setTabBarVisible(true);
    }
    lastScrollY.current = y;
  };

  useEffect(() => {
    setTabBarVisible(true);
    lastScrollY.current = 0;
  }, [tab, screen]);

  const isWholesale = user?.role === 'wholesaler';
  const priceOf = (p) => (isWholesale && p.wholesalePrice !== undefined ? p.wholesalePrice : p.retailPrice);

  const notify = (title, message) => {
    const text = message ? `${title} · ${message}` : title;
    if (Platform.OS === 'web') {
      setToast(text);
      if (toastTimer.current) clearTimeout(toastTimer.current);
      toastTimer.current = setTimeout(() => setToast(''), 2600);
    } else {
      Alert.alert(title, message || '');
    }
  };

  const call = async (path, method = 'GET', body, tok = token) => {
    const r = await fetch(API + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(data.message || 'Something went wrong');
    return data;
  };

  const loadProducts = async (tok = token) => {
    if (!API) {
      setProducts(FALLBACK_PRODUCTS);
      return FALLBACK_PRODUCTS;
    }
    try {
      const list = await call('/products', 'GET', null, tok);
      setProducts(list);
      return list;
    } catch {
      setProducts(FALLBACK_PRODUCTS);
      return FALLBACK_PRODUCTS;
    }
  };

  useEffect(() => {
    (async () => {
      try {
        const [savedToken, savedCart, savedWish] = await Promise.all([
          AsyncStorage.getItem('dyra_token'),
          AsyncStorage.getItem('dyra_cart'),
          AsyncStorage.getItem('dyra_wishlist'),
        ]);
        if (savedCart) setCart(JSON.parse(savedCart));
        if (savedWish) setWishlist(JSON.parse(savedWish));
        if (!API) {
          setProducts(FALLBACK_PRODUCTS);
          return;
        }
        const cats = await call('/products/categories', 'GET', null, '').catch(() => []);
        if (cats.length) setCategories(['All', ...cats.map((c) => c.name)]);
        if (savedToken) {
          const me = await call('/auth/me', 'GET', null, savedToken).catch(() => null);
          if (me) {
            setToken(savedToken);
            setUser(me);
            await loadProducts(savedToken);
            if (me.role === 'wholesaler') {
              call('/orders/my', 'GET', null, savedToken).then(setOrders).catch(() => {});
            }
          } else {
            await loadProducts('');
          }
        } else {
          await loadProducts('');
        }
      } catch {
        setProducts(FALLBACK_PRODUCTS);
      } finally {
        setLoading(false);
      }
    })();
    return () => { if (toastTimer.current) clearTimeout(toastTimer.current); };
  }, []);

  useEffect(() => { AsyncStorage.setItem('dyra_cart', JSON.stringify(cart)); }, [cart]);
  useEffect(() => { AsyncStorage.setItem('dyra_wishlist', JSON.stringify(wishlist)); }, [wishlist]);

  useEffect(() => {
    if (tab !== 'home' || screen) return;
    const t = setInterval(() => setSlideIdx((i) => (i + 1) % HERO_SLIDES.length), 5500);
    return () => clearInterval(t);
  }, [tab, screen]);

  const visible = useMemo(() => products.filter((p) =>
    (category === 'All' || p.category === category) &&
    p.name.toLowerCase().includes(search.toLowerCase())), [products, category, search]);
  const featured = useMemo(() => {
    const f = products.filter((p) => p.featured);
    return f.length ? f : products;
  }, [products]);

  const categoryThumb = (catName) => {
    if (CATEGORY_ARTWORK[catName]) return CATEGORY_ARTWORK[catName];
    const match = products.find((p) => p.category === catName && p.images?.[0]);
    return match ? match.images[0] : SITE_IMAGES.hero;
  };

  const cartDetailed = cart.map((line) => {
    const p = products.find((x) => x._id === line.product);
    return p ? { ...line, productObj: p, price: priceOf(p) } : null;
  }).filter(Boolean);
  const subtotal = cartDetailed.reduce((s, l) => s + l.price * l.qty, 0);
  const deliveryFee = subtotal >= 1000 || subtotal === 0 ? 0 : 30;
  const total = subtotal + deliveryFee;
  const cartCount = cart.reduce((s, l) => s + l.qty, 0);

  const addToCart = (p, qty = 1) => {
    const min = isWholesale ? (p.moq || 1) : 1;
    let blocked = false;
    setCart((prev) => {
      const existing = prev.find((l) => l.product === p._id);
      const nextQty = Math.max(min, (existing?.qty || 0) + qty);
      if (nextQty > p.stock) {
        blocked = true;
        notify('Stock limit', 'Only ' + p.stock + ' available');
        return prev;
      }
      return existing
        ? prev.map((l) => (l.product === p._id ? { ...l, qty: nextQty } : l))
        : [...prev, { product: p._id, qty: nextQty }];
    });
    if (!blocked) notify('Added to bag', p.name);
  };

  const setQty = (p, qty) => {
    const min = isWholesale ? (p.moq || 1) : 1;
    if (qty < min) {
      if (isWholesale && qty > 0) return notify('Wholesale MOQ', 'Minimum ' + min + ' pieces');
      return setCart((prev) => prev.filter((l) => l.product !== p._id));
    }
    if (qty > p.stock) return notify('Stock limit', 'Only ' + p.stock + ' available');
    setCart((prev) => prev.map((l) => (l.product === p._id ? { ...l, qty } : l)));
  };

  const toggleWish = async (p) => {
    const has = wishlist.includes(p._id);
    setWishlist((prev) => (has ? prev.filter((id) => id !== p._id) : [...prev, p._id]));
    notify(has ? 'Removed from saved' : 'Saved to wishlist', p.name);
    if (token) call('/auth/wishlist/' + p._id, has ? 'DELETE' : 'POST').catch(() => {});
  };

  const doAuth = async () => {
    setBusy(true);
    try {
      const path = authMode === 'login' ? '/auth/login' : '/auth/register';
      const d = await call(path, 'POST', authForm, '');
      await AsyncStorage.setItem('dyra_token', d.token);
      setToken(d.token);
      setUser(d.user);
      await loadProducts(d.token);
      if (d.user.role === 'wholesaler') {
        call('/orders/my', 'GET', null, d.token).then(setOrders).catch(() => {});
        setWsTab('rates');
      }
      setScreen(null);
      setTab('account');
      notify('Welcome', d.user.role === 'wholesaler' ? 'Wholesale portal ready' : d.user.name);
    } catch (e) {
      notify('Sign in failed', e.message);
    } finally {
      setBusy(false);
    }
  };

  const logout = async () => {
    await AsyncStorage.removeItem('dyra_token');
    setToken('');
    setUser(null);
    setOrders([]);
    loadProducts('').catch(() => {});
    setTab('home');
    notify('Signed out');
  };

  const loadOrders = async () => {
    try {
      setOrders(await call('/orders/my'));
      setScreen('orders');
    } catch (e) {
      notify('Orders', e.message);
    }
  };

  const placeOrder = async () => {
    if (!token) {
      setScreen('auth');
      return notify('Login required', 'Please sign in to place your order');
    }
    if (!checkout.name.trim() || !checkout.phone.trim() || !checkout.address.trim()) {
      return notify('Checkout', 'Name, phone and address are required');
    }
    setBusy(true);
    try {
      const d = await call('/orders', 'POST', {
        items: cart,
        paymentMethod: checkout.paymentMethod,
        customer: { ...checkout, email: checkout.email || user.email },
      });
      setCart([]);
      notify('Order placed', d.order.orderNumber + ' · ' + money(d.order.total));
      loadProducts().catch(() => {});
      loadOrders();
    } catch (e) {
      notify('Checkout', e.message);
    } finally {
      setBusy(false);
    }
  };

  const addStock = async (p) => {
    const qty = Math.floor(Number(stockDraft[p._id] ?? ''));
    if (!qty || qty <= 0) return notify('Add stock', 'Enter a positive quantity');
    setStockBusyId(p._id);
    try {
      const updated = await call('/products/' + p._id + '/stock', 'PATCH', { add: qty });
      setProducts((prev) => prev.map((x) => (x._id === p._id ? { ...x, stock: updated.stock } : x)));
      setStockDraft((prev) => ({ ...prev, [p._id]: '' }));
      notify('Stock updated', `${p.name} → ${updated.stock} pcs`);
    } catch (e) {
      notify('Stock update failed', e.message);
    } finally {
      setStockBusyId('');
    }
  };

  const openProduct = (item) => {
    setSelected(item);
    setScreen('product');
  };

  const ProductCard = ({ item, horizontal = false }) => {
    const wished = wishlist.includes(item._id);
    return (
      <TouchableOpacity
        activeOpacity={0.92}
        style={[s.card, horizontal && s.cardHorizontal]}
        onPress={() => openProduct(item)}
      >
        <View style={s.cardImgWrap}>
          {!!item.images?.[0] && <Image source={{ uri: item.images[0] }} style={s.cardImg} />}
          <TouchableOpacity
            style={s.wishFloat}
            onPress={() => toggleWish(item)}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Text style={{ fontSize: 15, color: wished ? '#C83B4A' : BRAND, lineHeight: 17 }}>
              {wished ? '♥' : '♡'}
            </Text>
          </TouchableOpacity>
          {isWholesale ? (
            <View style={s.moqPill}>
              <Text style={s.moqPillText}>MOQ {item.moq || 1}</Text>
            </View>
          ) : item.featured ? (
            <View style={s.featuredPill}>
              <Text style={s.featuredPillText}>SIGNATURE</Text>
            </View>
          ) : null}
        </View>
        <View style={s.cardBody}>
          <Text style={s.cardCat} numberOfLines={1}>
            {(item.collection || item.category || 'DIAMOND').toUpperCase()}
          </Text>
          <Text style={s.cardName} numberOfLines={2}>{item.name}</Text>
          <View style={s.cardDivider} />
          <View style={s.cardFooter}>
            <View style={{ flex: 1 }}>
              <Text style={s.cardPrice}>{money(priceOf(item))}</Text>
              {isWholesale && <Text style={s.cardSub}>Wholesale price</Text>}
            </View>
            <TouchableOpacity style={s.addPill} activeOpacity={0.85} onPress={() => addToCart(item)}>
              <Text style={s.addPillText}>+ Add</Text>
            </TouchableOpacity>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const brandHeaderJsx = (
    <View style={s.topBar}>
      <Image source={LOGO_PURPLE} style={s.headerLogo} resizeMode="contain" fadeDuration={0} />
      <View style={s.headerActions}>
        <TouchableOpacity
          style={s.headerIconBtn}
          onPress={() => { setTab('wishlist'); setScreen(null); }}
        >
          <Ionicons name={wishlist.length ? 'heart' : 'heart-outline'} size={18} color={wishlist.length ? '#C83B4A' : BRAND} />
          {wishlist.length > 0 && <View style={s.headerDot} />}
        </TouchableOpacity>
        <TouchableOpacity
          style={[s.headerIconBtn, cartCount > 0 && s.headerIconBtnActive]}
          onPress={() => { setTab('cart'); setScreen(null); }}
        >
          <CartIcon color={cartCount > 0 ? WHITE : BRAND} size={19} />
          {cartCount > 0 && (
            <View style={s.headerCartBadge}>
              <Text style={s.headerCartBadgeText}>{cartCount > 9 ? '9+' : cartCount}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );

  const SearchBar = ({ goShop = false }) => (
    <View style={s.searchRow}>
      <View style={s.searchBox}>
        <Ionicons name="search-outline" size={18} color={BRAND} />
        <TextInput
          style={s.searchInput}
          placeholder="Search rings, pendants, diamonds..."
          placeholderTextColor={MUTED}
          value={search}
          onChangeText={(v) => {
            setSearch(v);
            if (goShop && v.length === 1) setTab('shop');
          }}
        />
        {!!search && (
          <TouchableOpacity onPress={() => setSearch('')}>
            <Ionicons name="close-circle" size={18} color={MUTED} />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );

  const SectionHeader = ({ title, subtitle, actionLabel = 'See All', onAction }) => (
    <View style={s.sectionHead}>
      <View style={{ flex: 1 }}>
        <Text style={s.sectionTitle}>{title}</Text>
        {!!subtitle && <Text style={s.sectionSub}>{subtitle}</Text>}
      </View>
      {!!onAction && (
        <TouchableOpacity style={s.seeAllPill} onPress={onAction}>
          <Text style={s.seeAllText}>{actionLabel} →</Text>
        </TouchableOpacity>
      )}
    </View>
  );

  const renderShell = (content) => (
    <View style={s.outerBackdrop}>
      <StatusBar barStyle="dark-content" backgroundColor={BG} />
      <SafeAreaView style={s.phoneFrame}>
        <View style={{ flex: 1 }}>{content}</View>
        {!!toast && (
          <View style={s.toastWrap} pointerEvents="none">
            <View style={s.toastPill}>
              <Text style={s.toastText} numberOfLines={1}>{toast}</Text>
            </View>
          </View>
        )}
      </SafeAreaView>
    </View>
  );

  if (loading) {
    return renderShell(
      <View style={s.center}>
        <Image source={LOGO_PURPLE} style={s.brandLogoLg} resizeMode="contain" />
        <ActivityIndicator color={BRAND} size="small" />
        <Text style={s.muted}>Curating your collection...</Text>
      </View>
    );
  }

  // Dedicated Wholesaler Portal (completely separate from customer shopping view)
  if (isWholesale && screen !== 'checkout') {
    const wsVisible = products.filter((p) =>
      p.name.toLowerCase().includes(wsSearch.toLowerCase()) ||
      (p.category || '').toLowerCase().includes(wsSearch.toLowerCase())
    );
    const wsTotalValue = orders
      .filter((o) => o.status !== 'cancelled')
      .reduce((sum, o) => sum + Number(o.total || 0), 0);

    return renderShell(
      <View style={{ flex: 1, backgroundColor: '#F6F5F2' }}>
        {/* Top Portal Header */}
        <View style={s.wsHeader}>
          <View style={{ flex: 1 }}>
            <Image source={LOGO_PURPLE} style={s.wsLogo} resizeMode="contain" fadeDuration={0} />
            <Text style={s.wsCompany} numberOfLines={1}>
              {user.company || user.name} · WHOLESALE PORTAL
            </Text>
          </View>
          <View style={s.headerActions}>
            <TouchableOpacity
              style={[s.headerIconBtn, cartCount > 0 && s.headerIconBtnActive]}
              onPress={() => {
                setCheckout((c) => ({
                  ...c,
                  name: c.name || user?.name || '',
                  email: c.email || user?.email || '',
                  phone: c.phone || user?.phone || '',
                }));
                setScreen('checkout');
              }}
            >
              <CartIcon color={cartCount > 0 ? WHITE : BRAND} size={18} />
              {cartCount > 0 && (
                <View style={s.headerCartBadge}>
                  <Text style={s.headerCartBadgeText}>{cartCount > 9 ? '9+' : cartCount}</Text>
                </View>
              )}
            </TouchableOpacity>
            <TouchableOpacity style={s.wsLogoutBtn} onPress={logout}>
              <Text style={s.wsLogoutText}>Sign Out</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* KPI Row */}
        <View style={s.wsKpiRow}>
          <View style={s.wsKpiCard}>
            <Text style={s.wsKpiVal}>{products.length}</Text>
            <Text style={s.wsKpiLabel}>LIVE SKUS</Text>
          </View>
          <View style={s.wsKpiCard}>
            <Text style={s.wsKpiVal}>{orders.length}</Text>
            <Text style={s.wsKpiLabel}>MY ORDERS</Text>
          </View>
          <View style={s.wsKpiCard}>
            <Text style={s.wsKpiVal}>{money(wsTotalValue)}</Text>
            <Text style={s.wsKpiLabel}>TOTAL VALUE</Text>
          </View>
        </View>

        {/* Portal Tab Switcher */}
        <View style={s.wsTabRow}>
          <TouchableOpacity
            style={[s.wsTabBtn, wsTab === 'rates' && s.wsTabBtnOn]}
            onPress={() => setWsTab('rates')}
          >
            <Text style={[s.wsTabText, wsTab === 'rates' && s.wsTabTextOn]}>
              Wholesale Rates & Stock
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[s.wsTabBtn, wsTab === 'orders' && s.wsTabBtnOn]}
            onPress={() => {
              setWsTab('orders');
              call('/orders/my').then(setOrders).catch(() => {});
            }}
          >
            <Text style={[s.wsTabText, wsTab === 'orders' && s.wsTabTextOn]}>
              Orders ({orders.length})
            </Text>
          </TouchableOpacity>
        </View>

        {wsTab === 'rates' ? (
          <View style={{ flex: 1 }}>
            <View style={{ paddingHorizontal: 14, paddingBottom: 10 }}>
              <View style={[s.searchBox, { backgroundColor: WHITE }]}>
                <Ionicons name="search-outline" size={18} color={BRAND} />
                <TextInput
                  style={s.searchInput}
                  placeholder="Search SKU or category..."
                  placeholderTextColor={MUTED}
                  value={wsSearch}
                  onChangeText={setWsSearch}
                />
                {!!wsSearch && (
                  <TouchableOpacity onPress={() => setWsSearch('')}>
                    <Ionicons name="close-circle" size={18} color={MUTED} />
                  </TouchableOpacity>
                )}
              </View>
            </View>

            {/* Table Header */}
            <View style={s.wsTableHead}>
              <Text style={[s.wsColHead, { flex: 1.4 }]}>ITEM</Text>
              <Text style={[s.wsColHead, { flex: 0.95 }]}>RATE / MOQ</Text>
              <Text style={[s.wsColHead, { flex: 1, textAlign: 'right' }]}>ADD STOCK</Text>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 14, paddingBottom: 28, gap: 10 }}>
              {wsVisible.map((p) => (
                <View key={p._id} style={s.wsRowCard}>
                  <View style={s.wsRowTop}>
                    {/* Item col */}
                    <View style={{ flex: 1.4, flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                      {!!p.images?.[0] && <Image source={{ uri: p.images[0] }} style={s.wsThumb} />}
                      <View style={{ flex: 1 }}>
                        <Text style={s.wsItemName} numberOfLines={2}>{p.name}</Text>
                        <Text style={s.wsItemSub}>{p.category} · Stock: <Text style={{ color: p.stock <= 5 ? '#B54747' : '#1F7A4D', fontWeight: '700' }}>{p.stock}</Text></Text>
                      </View>
                    </View>

                    {/* Rate / MOQ col */}
                    <View style={{ flex: 0.95, paddingHorizontal: 4 }}>
                      <Text style={s.wsRate}>{money(priceOf(p))}</Text>
                      <Text style={s.wsRetail}>Retail {money(p.retailPrice)}</Text>
                      <View style={s.wsMoqChip}>
                        <Text style={s.wsMoqText}>MOQ {p.moq || 1}</Text>
                      </View>
                    </View>

                    {/* Add Stock col */}
                    <View style={{ flex: 1, alignItems: 'flex-end', gap: 6 }}>
                      <View style={s.wsStockCtrl}>
                        <TextInput
                          style={s.wsStockInput}
                          placeholder="+Qty"
                          placeholderTextColor={MUTED}
                          keyboardType="number-pad"
                          value={stockDraft[p._id] || ''}
                          onChangeText={(v) => setStockDraft((prev) => ({ ...prev, [p._id]: v.replace(/[^0-9]/g, '') }))}
                        />
                        <TouchableOpacity
                          style={s.wsStockSaveBtn}
                          disabled={stockBusyId === p._id}
                          onPress={() => addStock(p)}
                        >
                          <Text style={s.wsStockSaveText}>
                            {stockBusyId === p._id ? '...' : '+ Add'}
                          </Text>
                        </TouchableOpacity>
                      </View>
                      <TouchableOpacity style={s.wsOrderBtn} onPress={() => addToCart(p, p.moq || 1)}>
                        <Text style={s.wsOrderBtnText}>Order MOQ</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              ))}
              {!wsVisible.length && (
                <View style={s.emptyBox}>
                  <Text style={s.emptyTitle}>No matching SKUs</Text>
                  <Text style={s.muted}>Try another keyword.</Text>
                </View>
              )}
            </ScrollView>
          </View>
        ) : (
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 14, paddingBottom: 28 }}>
            {!orders.length ? (
              <View style={s.emptyBox}>
                <Text style={s.emptyTitle}>No wholesale orders yet</Text>
                <Text style={s.muted}>Tap "Order MOQ" on any item to place your first trade order.</Text>
              </View>
            ) : orders.map((o) => (
              <View key={o._id} style={s.orderCard}>
                <View style={s.orderHead}>
                  <Text style={s.orderNo}>{o.orderNumber}</Text>
                  <View style={s.statusPill}>
                    <Text style={s.statusText}>{(o.status || 'pending').toUpperCase()}</Text>
                  </View>
                </View>
                <Text style={s.muted}>
                  {new Date(o.createdAt).toLocaleDateString()} · {o.paymentMethod.toUpperCase()} ({o.paymentStatus})
                </Text>
                <View style={{ marginVertical: 10 }}>
                  {o.items.map((i, idx) => (
                    <Text key={idx} style={{ color: INK, fontSize: 13, marginVertical: 2, fontFamily: FONT_SANS }}>
                      {i.qty} × {i.name} — {money(i.price * i.qty)}
                    </Text>
                  ))}
                </View>
                <View style={[s.line, { borderBottomWidth: 0, paddingBottom: 0 }]}>
                  <Text style={s.muted}>Delivery {o.deliveryFee === 0 ? 'FREE' : money(o.deliveryFee)}</Text>
                  <Text style={s.totalVal}>{money(o.total)}</Text>
                </View>
              </View>
            ))}
          </ScrollView>
        )}
      </View>
    );
  }

  let body = null;

  if (screen === 'product' && selected) {
    const wished = wishlist.includes(selected._id);
    body = (
      <View style={{ flex: 1 }}>
        <View style={s.screenHeader}>
          <TouchableOpacity style={s.circleNav} onPress={() => setScreen(null)}>
            <Text style={s.circleNavText}>‹</Text>
          </TouchableOpacity>
          <Text style={s.screenTitle}>Piece Details</Text>
          <TouchableOpacity style={s.circleNav} onPress={() => toggleWish(selected)}>
            <Text style={[s.circleNavText, { color: wished ? '#C83B4A' : BRAND, fontSize: 16 }]}>
              {wished ? '♥' : '♡'}
            </Text>
          </TouchableOpacity>
        </View>
        <ScrollView contentContainerStyle={s.padScroll} showsVerticalScrollIndicator={false}>
          <View style={s.detailImgWrap}>
            {!!selected.images?.[0] && <Image source={{ uri: selected.images[0] }} style={s.detailImg} />}
            {isWholesale && (
              <View style={[s.moqPill, { top: 14, left: 14 }]}>
                <Text style={s.moqPillText}>WHOLESALE · MOQ {selected.moq || 1}</Text>
              </View>
            )}
          </View>
          {(selected.images || []).length > 1 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingTop: 12 }}>
              {(selected.images || []).map((uri, i) => (
                <View key={i} style={s.detailThumbWrap}>
                  <Image source={{ uri }} style={s.detailThumb} />
                </View>
              ))}
            </ScrollView>
          )}
          <View style={s.detailMetaRow}>
            <View style={s.softTag}>
              <Text style={s.softTagText}>{(selected.collection || selected.category || 'DIAMOND').toUpperCase()}</Text>
            </View>
            <Text style={[s.stockText, { color: selected.stock > 0 ? '#1F7A4D' : '#B54747' }]}>
              {selected.stock > 0 ? `● In stock (${selected.stock})` : '● Out of stock'}
            </Text>
          </View>
          <Text style={s.detailName}>{selected.name}</Text>
          <View style={s.priceRow}>
            <Text style={s.detailPrice}>{money(priceOf(selected))}</Text>
            {isWholesale && <Text style={s.retailStrike}>Retail {money(selected.retailPrice)}</Text>}
          </View>
          {isWholesale && (
            <View style={s.wholesaleNote}>
              <Text style={s.wholesaleNoteText}>
                Wholesale account active · Minimum order {selected.moq || 1} pcs
              </Text>
            </View>
          )}
          <View style={s.perkRow}>
            <View style={s.perkItem}><Text style={s.perkIcon}>✦</Text><Text style={s.perkText}>Natural{'\n'}Diamonds</Text></View>
            <View style={s.perkSep} />
            <View style={s.perkItem}><Text style={s.perkIcon}>✦</Text><Text style={s.perkText}>Free Delivery{'\n'}AED 1,000+</Text></View>
            <View style={s.perkSep} />
            <View style={s.perkItem}><Text style={s.perkIcon}>✦</Text><Text style={s.perkText}>COD{'\n'}Available</Text></View>
          </View>
          {!!selected.description && <Text style={s.detailDesc}>{selected.description}</Text>}
          <TouchableOpacity style={s.primaryBtnWide} activeOpacity={0.9} onPress={() => addToCart(selected)}>
            <Text style={s.primaryBtnText}>
              Add to Bag{isWholesale ? ` (MOQ ${selected.moq || 1})` : ''}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.secondaryBtnWide} onPress={() => { setScreen(null); setTab('cart'); }}>
            <Text style={s.secondaryBtnText}>View Bag{cartCount ? ` (${cartCount})` : ''}</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    );
  } else if (screen === 'auth') {
    body = (
      <View style={{ flex: 1 }}>
        <View style={s.screenHeader}>
          <TouchableOpacity style={s.circleNav} onPress={() => setScreen(null)}>
            <Text style={s.circleNavText}>‹</Text>
          </TouchableOpacity>
          <Text style={s.screenTitle}>{authMode === 'login' ? 'Sign In' : 'Create Account'}</Text>
          <View style={{ width: 38 }} />
        </View>
        <ScrollView contentContainerStyle={s.padScroll} showsVerticalScrollIndicator={false}>
          <View style={s.authHero}>
            <Image source={LOGO_PURPLE} style={s.brandLogoLg} resizeMode="contain" />
            <Text style={s.authTitle}>{authMode === 'login' ? 'Welcome Back' : 'Join Dyra Diamonds'}</Text>
            <Text style={s.authSub}>
              {authMode === 'login'
                ? 'Sign in for checkout, order tracking & synced wishlist. Wholesalers use admin-issued credentials.'
                : 'Create a customer account for effortless checkout and saved pieces.'}
            </Text>
          </View>
          <View style={s.formCard}>
            {authMode === 'register' && (
              <>
                <TextInput style={s.input} placeholder="Full name" placeholderTextColor={MUTED} value={authForm.name} onChangeText={(v) => setAuthForm({ ...authForm, name: v })} />
                <TextInput style={s.input} placeholder="Phone number" placeholderTextColor={MUTED} keyboardType="phone-pad" value={authForm.phone} onChangeText={(v) => setAuthForm({ ...authForm, phone: v })} />
              </>
            )}
            <TextInput style={s.input} placeholder="Email address" placeholderTextColor={MUTED} autoCapitalize="none" keyboardType="email-address" value={authForm.email} onChangeText={(v) => setAuthForm({ ...authForm, email: v })} />
            <TextInput style={s.input} placeholder="Password" placeholderTextColor={MUTED} secureTextEntry value={authForm.password} onChangeText={(v) => setAuthForm({ ...authForm, password: v })} />
            <TouchableOpacity style={s.primaryBtnWide} onPress={doAuth} disabled={busy}>
              <Text style={s.primaryBtnText}>
                {busy ? 'Please wait...' : authMode === 'login' ? 'Sign In' : 'Create Account'}
              </Text>
            </TouchableOpacity>
          </View>
          <TouchableOpacity
            style={{ alignItems: 'center', marginTop: 18 }}
            onPress={() => setAuthMode(authMode === 'login' ? 'register' : 'login')}
          >
            <Text style={s.linkText}>
              {authMode === 'login' ? 'New customer? Create an account' : 'Already have an account? Sign in'}
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    );
  } else if (screen === 'checkout') {
    body = (
      <View style={{ flex: 1 }}>
        <View style={s.screenHeader}>
          <TouchableOpacity style={s.circleNav} onPress={() => setScreen(null)}>
            <Text style={s.circleNavText}>‹</Text>
          </TouchableOpacity>
          <Text style={s.screenTitle}>Checkout</Text>
          <View style={{ width: 38 }} />
        </View>
        <ScrollView contentContainerStyle={s.padScroll} showsVerticalScrollIndicator={false}>
          {!token && (
            <TouchableOpacity style={s.warnCard} onPress={() => setScreen('auth')}>
              <Text style={s.warnText}>Please sign in to place your order →</Text>
            </TouchableOpacity>
          )}
          <View style={s.summaryCard}>
            <Text style={s.sectionMini}>ORDER SUMMARY</Text>
            {cartDetailed.map((l) => (
              <View key={l.product} style={s.line}>
                <Text style={{ color: INK, flex: 1, fontSize: 13, fontFamily: FONT_SANS }} numberOfLines={1}>
                  {l.qty} × {l.productObj.name}
                </Text>
                <Text style={s.lineVal}>{money(l.price * l.qty)}</Text>
              </View>
            ))}
            <View style={s.line}>
              <Text style={s.muted}>Subtotal</Text>
              <Text style={s.lineVal}>{money(subtotal)}</Text>
            </View>
            <View style={s.line}>
              <Text style={s.muted}>UAE Delivery</Text>
              <Text style={[s.lineVal, deliveryFee === 0 && { color: '#1F7A4D' }]}>
                {deliveryFee === 0 ? 'FREE' : money(deliveryFee)}
              </Text>
            </View>
            <View style={[s.line, { borderBottomWidth: 0, paddingBottom: 0 }]}>
              <Text style={s.totalLabel}>Total</Text>
              <Text style={s.totalVal}>{money(total)}</Text>
            </View>
          </View>

          <Text style={s.fieldLabel}>Delivery Details</Text>
          <TextInput style={s.input} placeholder="Full name *" placeholderTextColor={MUTED} value={checkout.name} onChangeText={(v) => setCheckout({ ...checkout, name: v })} />
          <TextInput style={s.input} placeholder="Phone *" placeholderTextColor={MUTED} keyboardType="phone-pad" value={checkout.phone} onChangeText={(v) => setCheckout({ ...checkout, phone: v })} />
          <TextInput style={s.input} placeholder="Email" placeholderTextColor={MUTED} autoCapitalize="none" value={checkout.email} onChangeText={(v) => setCheckout({ ...checkout, email: v })} />
          <TextInput style={s.input} placeholder="Delivery address *" placeholderTextColor={MUTED} value={checkout.address} onChangeText={(v) => setCheckout({ ...checkout, address: v })} />

          <Text style={s.fieldLabel}>Emirate</Text>
          <View style={s.chipRow}>
            {EMIRATES.map((e) => (
              <TouchableOpacity
                key={e}
                style={[s.chip, checkout.emirate === e && s.chipOn]}
                onPress={() => setCheckout({ ...checkout, emirate: e })}
              >
                <Text style={[s.chipText, checkout.emirate === e && s.chipTextOn]}>{e}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <TextInput style={s.input} placeholder="Order notes (optional)" placeholderTextColor={MUTED} value={checkout.notes} onChangeText={(v) => setCheckout({ ...checkout, notes: v })} />

          <Text style={s.fieldLabel}>Payment Method</Text>
          <TouchableOpacity
            style={[s.payOption, checkout.paymentMethod === 'cod' && s.payOn]}
            onPress={() => setCheckout({ ...checkout, paymentMethod: 'cod' })}
          >
            <Text style={s.payTitle}>Cash on Delivery</Text>
            <Text style={s.muted}>Pay safely when your order arrives</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[s.payOption, checkout.paymentMethod === 'online' && s.payOn]}
            onPress={() => setCheckout({ ...checkout, paymentMethod: 'online' })}
          >
            <Text style={s.payTitle}>Online Payment (Card)</Text>
            <Text style={s.muted}>Gateway setup pending — order saved, store will confirm.</Text>
          </TouchableOpacity>

          <TouchableOpacity style={s.primaryBtnWide} onPress={placeOrder} disabled={busy || !cart.length}>
            <Text style={s.primaryBtnText}>
              {busy ? 'Placing order...' : `Place Order · ${money(total)}`}
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    );
  } else if (screen === 'orders') {
    body = (
      <View style={{ flex: 1 }}>
        <View style={s.screenHeader}>
          <TouchableOpacity style={s.circleNav} onPress={() => setScreen(null)}>
            <Text style={s.circleNavText}>‹</Text>
          </TouchableOpacity>
          <Text style={s.screenTitle}>My Orders</Text>
          <View style={{ width: 38 }} />
        </View>
        <ScrollView contentContainerStyle={s.padScroll} showsVerticalScrollIndicator={false}>
          {!orders.length && (
            <View style={s.emptyBox}>
              <Text style={s.emptyTitle}>No orders yet</Text>
              <Text style={s.muted}>Your placed orders will appear here.</Text>
            </View>
          )}
          {orders.map((o) => (
            <View key={o._id} style={s.orderCard}>
              <View style={s.orderHead}>
                <Text style={s.orderNo}>{o.orderNumber}</Text>
                <View style={s.statusPill}>
                  <Text style={s.statusText}>{(o.status || 'pending').toUpperCase()}</Text>
                </View>
              </View>
              <Text style={s.muted}>
                {new Date(o.createdAt).toLocaleDateString()} · {o.paymentMethod.toUpperCase()} ({o.paymentStatus})
              </Text>
              <View style={{ marginVertical: 10 }}>
                {o.items.map((i, idx) => (
                  <Text key={idx} style={{ color: INK, fontSize: 13, marginVertical: 2, fontFamily: FONT_SANS }}>
                    {i.qty} × {i.name} — {money(i.price * i.qty)}
                  </Text>
                ))}
              </View>
              <View style={[s.line, { borderBottomWidth: 0, paddingBottom: 0 }]}>
                <Text style={s.muted}>Delivery {o.deliveryFee === 0 ? 'FREE' : money(o.deliveryFee)}</Text>
                <Text style={s.totalVal}>{money(o.total)}</Text>
              </View>
            </View>
          ))}
        </ScrollView>
      </View>
    );
  } else if (tab === 'home') {
    const activeSlide = HERO_SLIDES[slideIdx];
    const gridCats = categories.filter((c) => c !== 'All').slice(0, 4);
    const pairs = chunkPairs(products);
    body = (
      <ScrollView
        showsVerticalScrollIndicator={false}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingBottom: 92 }}
      >
        {brandHeaderJsx}
        <SearchBar goShop />

        {/* Hero Banner Carousel (all slides pre-mounted to prevent blinking) */}
        <View style={s.heroCard}>
          {HERO_SLIDES.map((sl, i) => (
            <Image
              key={sl.id}
              source={{ uri: sl.image }}
              style={[s.heroImg, { opacity: i === slideIdx ? 1 : 0 }]}
              fadeDuration={0}
            />
          ))}
          <View style={s.heroScrim} />
          <View style={s.heroTopRow}>
            <Image source={LOGO_WHITE} style={s.heroLogo} resizeMode="contain" fadeDuration={0} />
            <View style={s.heroBadge}>
              <Text style={s.heroBadgeText}>{activeSlide.badge}</Text>
            </View>
          </View>
          <View style={s.heroBottom}>
            <Text style={s.heroTitle}>{activeSlide.title}</Text>
            <Text style={s.heroSub}>{activeSlide.subtitle}</Text>
            <View style={s.heroActionRow}>
              <TouchableOpacity
                style={s.heroCta}
                activeOpacity={0.9}
                onPress={() => {
                  setCategory(activeSlide.category);
                  setTab('shop');
                }}
              >
                <Text style={s.heroCtaText}>{activeSlide.cta} →</Text>
              </TouchableOpacity>
              <View style={s.dotRow}>
                {HERO_SLIDES.map((sl, i) => (
                  <TouchableOpacity key={sl.id} onPress={() => setSlideIdx(i)} hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}>
                    <View style={[s.dot, i === slideIdx && s.dotActive]} />
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </View>
        </View>

        {/* Trust strip */}
        <View style={s.trustStrip}>
          <Text style={s.trustItem}>✦ Natural Diamonds</Text>
          <Text style={s.trustDot}>·</Text>
          <Text style={s.trustItem}>✦ Designed in Dubai</Text>
          <Text style={s.trustDot}>·</Text>
          <Text style={s.trustItem}>✦ COD Available</Text>
        </View>

        {isWholesale && (
          <View style={s.wsBanner}>
            <Text style={s.wsBannerText}>● Wholesale account active · Trade prices & MOQ enabled</Text>
          </View>
        )}

        {/* Category Collection */}
        <SectionHeader
          title="Shop by Category"
          subtitle="Explore signature silhouettes"
          onAction={() => { setCategory('All'); setTab('shop'); }}
        />
        <View style={s.catGrid}>
          {gridCats.map((c) => (
            <TouchableOpacity
              key={c}
              style={s.catItem}
              activeOpacity={0.86}
              onPress={() => { setCategory(c); setTab('shop'); }}
            >
              <View style={s.catTile}>
                <Image source={{ uri: categoryThumb(c) }} style={s.catImg} resizeMode="contain" />
              </View>
              <Text style={s.catLabel} numberOfLines={1}>{c}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Editorial Headline */}
        <View style={s.editorialQuote}>
          <Text style={s.quoteEyebrow}>DYRA DIAMONDS</Text>
          <Text style={s.quoteTitle}>Jewellery Made to Be Remembered</Text>
          <Text style={s.quoteSub}>Limited creations, masterfully set to celebrate proportion and light.</Text>
        </View>

        {/* Top Trends horizontal carousel */}
        <SectionHeader
          title="Featured Pieces"
          subtitle="Most-loved creations"
          onAction={() => { setCategory('All'); setTab('shop'); }}
        />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 18, gap: 12, paddingBottom: 8 }}
        >
          {featured.slice(0, 6).map((item) => (
            <ProductCard key={item._id} item={item} horizontal />
          ))}
        </ScrollView>

        {/* Bridal Editorial Banner */}
        <TouchableOpacity
          activeOpacity={0.92}
          style={s.editorialCard}
          onPress={() => { setCategory('Rings'); setTab('shop'); }}
        >
          <Image source={{ uri: SITE_IMAGES.bridal }} style={s.editorialImg} />
          <View style={s.editorialScrim} />
          <View style={s.editorialOverlay}>
            <Text style={s.editorialEyebrow}>BRIDAL COLLECTIONS</Text>
            <Text style={s.editorialTitle}>For the Day You Remember Forever</Text>
            <View style={s.heroCtaLight}>
              <Text style={s.heroCtaLightText}>View Bridal Rings</Text>
            </View>
          </View>
        </TouchableOpacity>

        {/* Coming Soon Duo */}
        <SectionHeader title="Upcoming Edits" subtitle="Sneak peek from our atelier" />
        <View style={s.comingRow}>
          <View style={s.comingCard}>
            <Image source={{ uri: SITE_IMAGES.luxe }} style={s.comingImg} />
            <View style={s.comingScrim} />
            <View style={s.comingBody}>
              <Text style={s.comingTag}>COMING SOON</Text>
              <Text style={s.comingTitle}>9 to 5 Luxe</Text>
              <Text style={s.comingSub}>Executive Spark</Text>
            </View>
          </View>
          <View style={s.comingCard}>
            <Image source={{ uri: SITE_IMAGES.rizz }} style={s.comingImg} />
            <View style={s.comingScrim} />
            <View style={s.comingBody}>
              <Text style={s.comingTag}>COMING SOON</Text>
              <Text style={s.comingTitle}>Rizz Stacks</Text>
              <Text style={s.comingSub}>Minimal Layers</Text>
            </View>
          </View>
        </View>

        {/* All Ornaments balanced 2-col grid */}
        <SectionHeader
          title={`All Ornaments (${products.length})`}
          subtitle="Full live catalogue"
          actionLabel="Filter"
          onAction={() => { setCategory('All'); setTab('shop'); }}
        />
        {products.length === 0 ? (
          <View style={s.emptyBox}>
            <Text style={s.emptyTitle}>No ornaments loaded yet</Text>
            <Text style={s.muted}>Could not reach {API}.</Text>
            <TouchableOpacity
              style={[s.primaryBtnWide, { paddingHorizontal: 26 }]}
              onPress={() => loadProducts().catch((e) => notify('Load failed', e.message))}
            >
              <Text style={s.primaryBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={s.gridContainer}>
            {pairs.map((pair, rIdx) => (
              <View key={rIdx} style={s.gridRow}>
                {pair.map((item) => (
                  <View key={item._id} style={{ flex: 1 }}>
                    <ProductCard item={item} />
                  </View>
                ))}
                {pair.length === 1 && <View style={{ flex: 1 }} />}
              </View>
            ))}
          </View>
        )}

        {/* Signature Purple Brand Footer */}
          <View style={s.brandFooter}>
            <Image source={LOGO_WHITE} style={s.footerLogo} resizeMode="contain" />
            <Text style={s.footerTag}>Dubai, United Arab Emirates</Text>
            <Text style={s.footerSub}>Natural diamond jewellery · Delivery AED 30 · Free above AED 1,000</Text>
          </View>
      </ScrollView>
    );
  } else if (tab === 'shop') {
    const pairs = chunkPairs(visible);
    body = (
      <View style={{ flex: 1 }}>
        <View style={s.topBarCompact}>
          <Text style={s.pageTitle}>Collections</Text>
          <Text style={s.countMuted}>{visible.length} pieces</Text>
        </View>
        <SearchBar />
        <View style={s.catScrollWrap}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 18, gap: 8 }}>
            {categories.map((c) => (
              <TouchableOpacity
                key={c}
                style={[s.chip, category === c && s.chipOn]}
                onPress={() => setCategory(c)}
              >
                <Text style={[s.chipText, category === c && s.chipTextOn]}>{c}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
        <ScrollView
          showsVerticalScrollIndicator={false}
          onScroll={handleScroll}
          scrollEventThrottle={16}
          contentContainerStyle={{ paddingBottom: 92, paddingTop: 4 }}
        >
          {!visible.length ? (
            <View style={s.emptyBox}>
              <Text style={s.emptyTitle}>No matches found</Text>
              <Text style={s.muted}>Try another keyword or switch category.</Text>
            </View>
          ) : (
            <View style={s.gridContainer}>
              {pairs.map((pair, rIdx) => (
                <View key={rIdx} style={s.gridRow}>
                  {pair.map((item) => (
                    <View key={item._id} style={{ flex: 1 }}>
                      <ProductCard item={item} />
                    </View>
                  ))}
                  {pair.length === 1 && <View style={{ flex: 1 }} />}
                </View>
              ))}
            </View>
          )}
        </ScrollView>
      </View>
    );
  } else if (tab === 'wishlist') {
    const items = products.filter((p) => wishlist.includes(p._id));
    const pairs = chunkPairs(items);
    body = (
      <View style={{ flex: 1 }}>
        <View style={s.topBarCompact}>
          <Text style={s.pageTitle}>Saved Pieces</Text>
          <Text style={s.countMuted}>{items.length} items</Text>
        </View>
        <ScrollView
          showsVerticalScrollIndicator={false}
          onScroll={handleScroll}
          scrollEventThrottle={16}
          contentContainerStyle={{ paddingBottom: 92, paddingTop: 6 }}
        >
          {!items.length ? (
            <View style={s.emptyBox}>
              <Text style={s.emptyIcon}>♡</Text>
              <Text style={s.emptyTitle}>Your wishlist is empty</Text>
              <Text style={s.muted}>Tap the heart icon on any piece to save it here.</Text>
              <TouchableOpacity style={[s.primaryBtnWide, { paddingHorizontal: 28 }]} onPress={() => setTab('shop')}>
                <Text style={s.primaryBtnText}>Browse Jewellery</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={s.gridContainer}>
              {pairs.map((pair, rIdx) => (
                <View key={rIdx} style={s.gridRow}>
                  {pair.map((item) => (
                    <View key={item._id} style={{ flex: 1 }}>
                      <ProductCard item={item} />
                    </View>
                  ))}
                  {pair.length === 1 && <View style={{ flex: 1 }} />}
                </View>
              ))}
            </View>
          )}
        </ScrollView>
      </View>
    );
  } else if (tab === 'cart') {
    body = (
      <View style={{ flex: 1 }}>
        <View style={s.topBarCompact}>
          <Text style={s.pageTitle}>Shopping Bag</Text>
          <Text style={s.countMuted}>{cartCount} items</Text>
        </View>
        <ScrollView contentContainerStyle={s.padScroll} showsVerticalScrollIndicator={false}>
          {!cartDetailed.length ? (
            <View style={s.emptyBox}>
              <Text style={s.emptyIcon}>◇</Text>
              <Text style={s.emptyTitle}>Your bag is empty</Text>
              <Text style={s.muted}>Explore our diamond collection to add pieces.</Text>
              <TouchableOpacity style={[s.primaryBtnWide, { paddingHorizontal: 28 }]} onPress={() => setTab('shop')}>
                <Text style={s.primaryBtnText}>Start Shopping</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              {cartDetailed.map((l) => (
                <View key={l.product} style={s.cartCard}>
                  {!!l.productObj.images?.[0] && (
                    <Image source={{ uri: l.productObj.images[0] }} style={s.cartThumb} />
                  )}
                  <View style={{ flex: 1, justifyContent: 'space-between' }}>
                    <View>
                      <Text style={s.cartName} numberOfLines={2}>{l.productObj.name}</Text>
                      <Text style={s.cardPrice}>{money(l.price)}</Text>
                      {isWholesale && <Text style={s.muted}>MOQ {l.productObj.moq || 1} pcs</Text>}
                    </View>
                    <View style={s.qtyRow}>
                      <View style={s.qtyWrap}>
                        <TouchableOpacity style={s.qtyBtn} onPress={() => setQty(l.productObj, l.qty - 1)}>
                          <Text style={{ color: INK, fontSize: 15 }}>−</Text>
                        </TouchableOpacity>
                        <Text style={s.qtyText}>{l.qty}</Text>
                        <TouchableOpacity style={s.qtyBtn} onPress={() => setQty(l.productObj, l.qty + 1)}>
                          <Text style={{ color: INK, fontSize: 15 }}>+</Text>
                        </TouchableOpacity>
                      </View>
                      <TouchableOpacity onPress={() => setCart((prev) => prev.filter((x) => x.product !== l.product))}>
                        <Text style={s.removeText}>Remove</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              ))}
              <View style={s.summaryCard}>
                <View style={s.line}>
                  <Text style={s.muted}>Subtotal</Text>
                  <Text style={s.lineVal}>{money(subtotal)}</Text>
                </View>
                <View style={s.line}>
                  <Text style={s.muted}>Delivery (free above AED 1,000)</Text>
                  <Text style={[s.lineVal, deliveryFee === 0 && { color: '#1F7A4D' }]}>
                    {deliveryFee === 0 ? 'FREE' : money(deliveryFee)}
                  </Text>
                </View>
                <View style={[s.line, { borderBottomWidth: 0, paddingBottom: 0 }]}>
                  <Text style={s.totalLabel}>Total</Text>
                  <Text style={s.totalVal}>{money(total)}</Text>
                </View>
              </View>
              <TouchableOpacity
                style={s.primaryBtnWide}
                onPress={() => {
                  setCheckout((c) => ({
                    ...c,
                    name: c.name || user?.name || '',
                    email: c.email || user?.email || '',
                    phone: c.phone || user?.phone || '',
                  }));
                  setScreen('checkout');
                }}
              >
                <Text style={s.primaryBtnText}>Proceed to Checkout</Text>
              </TouchableOpacity>
            </>
          )}
        </ScrollView>
      </View>
    );
  } else if (tab === 'account') {
    body = (
      <View style={{ flex: 1 }}>
        <View style={s.topBarCompact}>
          <Text style={s.pageTitle}>Profile</Text>
        </View>
        <ScrollView contentContainerStyle={s.padScroll} showsVerticalScrollIndicator={false}>
          {user ? (
            <>
              <View style={s.profileCard}>
                <View style={s.avatar}>
                  <Text style={s.avatarText}>{(user.name || 'D').slice(0, 1).toUpperCase()}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.profileName}>{user.name}</Text>
                  <Text style={s.muted}>{user.email}</Text>
                  <View style={s.rolePill}>
                    <Text style={s.rolePillText}>
                      {(user.role || 'customer').toUpperCase()}{user.company ? ` · ${user.company}` : ''}
                    </Text>
                  </View>
                </View>
              </View>
              {isWholesale && (
                <View style={[s.wsBanner, { marginHorizontal: 0 }]}>
                  <Text style={s.wsBannerText}>● Trade prices & MOQ active in shop</Text>
                </View>
              )}
              <TouchableOpacity style={s.menuRow} onPress={loadOrders}>
                <Text style={s.menuRowText}>My Orders</Text>
                <Text style={s.menuArrow}>›</Text>
              </TouchableOpacity>
              <TouchableOpacity style={s.menuRow} onPress={() => setTab('wishlist')}>
                <Text style={s.menuRowText}>Saved Pieces ({wishlist.length})</Text>
                <Text style={s.menuArrow}>›</Text>
              </TouchableOpacity>
              <TouchableOpacity style={s.secondaryBtnWide} onPress={logout}>
                <Text style={s.secondaryBtnText}>Sign Out</Text>
              </TouchableOpacity>
            </>
          ) : (
            <View style={s.profileHeroCard}>
              <Image source={LOGO_PURPLE} style={s.brandLogoLg} resizeMode="contain" />
              <Text style={s.authTitle}>Welcome to Dyra</Text>
              <Text style={[s.muted, { textAlign: 'center', marginTop: 6, paddingHorizontal: 8 }]}>
                Browse as guest or sign in for checkout, order tracking and wishlist sync.
                Wholesalers use admin-issued credentials.
              </Text>
              <TouchableOpacity
                style={[s.primaryBtnWide, { alignSelf: 'stretch' }]}
                onPress={() => { setAuthMode('login'); setScreen('auth'); }}
              >
                <Text style={s.primaryBtnText}>Sign In</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.secondaryBtnWide, { alignSelf: 'stretch' }]}
                onPress={() => { setAuthMode('register'); setScreen('auth'); }}
              >
                <Text style={s.secondaryBtnText}>Create Customer Account</Text>
              </TouchableOpacity>
            </View>
          )}
          <View style={s.infoCard}>
            <Text style={s.sectionMini}>DYRA DIAMONDS · DUBAI, UAE</Text>
            <Text style={s.muted}>Standard UAE delivery AED 30 · Free above AED 1,000</Text>
            <Text style={s.muted}>Cash on Delivery available on retail orders</Text>
          </View>
        </ScrollView>
      </View>
    );
  }

  const tabs = [
    ['home', '⌂', 'Home'],
    ['shop', '⊞', 'Shop'],
    ['wishlist', '♡', 'Saved'],
    ['cart', '◇', 'Bag'],
    ['account', '○', 'Profile'],
  ];

  return renderShell(
    <>
      <View style={{ flex: 1 }}>{body}</View>
      <Animated.View
        pointerEvents={tabBarShown ? 'auto' : 'none'}
        style={[
          s.tabBar,
          {
            opacity: tabAnim,
            transform: [{ translateY: tabAnim.interpolate({ inputRange: [0, 1], outputRange: [74, 0] }) }],
          },
        ]}
      >
        {tabs.map(([key, icon, label]) => {
          const active = tab === key && !screen;
          return (
            <TouchableOpacity
              key={key}
              style={s.tabBtn}
              activeOpacity={0.8}
              onPress={() => { setTab(key); setScreen(null); }}
            >
              <View style={s.tabPill}>
                <View style={s.tabIconWrap}>
                  {key === 'cart' ? (
                    <CartIcon color={active ? BRAND : MUTED} size={20} />
                  ) : (
                    <Ionicons
                      name={
                        key === 'home' ? (active ? 'home' : 'home-outline')
                          : key === 'shop' ? (active ? 'grid' : 'grid-outline')
                            : key === 'wishlist' ? (active ? 'heart' : 'heart-outline')
                              : (active ? 'person' : 'person-outline')
                      }
                      size={19}
                      color={active ? BRAND : MUTED}
                    />
                  )}
                  {key === 'cart' && cartCount > 0 && (
                    <View style={s.bagBadge}>
                      <Text style={s.bagBadgeText}>{cartCount > 9 ? '9+' : cartCount}</Text>
                    </View>
                  )}
                </View>
                <Text style={[s.tabLabel, active && s.tabLabelActive]}>{label}</Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </Animated.View>
    </>
  );
}

const s = StyleSheet.create({
  outerBackdrop: {
    flex: 1,
    backgroundColor: Platform.OS === 'web' ? OUTER_BG : BG,
    alignItems: Platform.OS === 'web' ? 'center' : 'stretch',
    justifyContent: 'center',
  },
  phoneFrame: {
    flex: 1,
    width: '100%',
    maxWidth: Platform.OS === 'web' && !IS_NARROW_WEB ? 430 : undefined,
    backgroundColor: BG,
    overflow: 'hidden',
    ...(Platform.OS === 'web' && !IS_NARROW_WEB
      ? {
          marginVertical: 12,
          borderRadius: 30,
          borderWidth: 1,
          borderColor: '#DCD6E8',
          shadowColor: BRAND_DEEP,
          shadowOpacity: 0.12,
          shadowRadius: 30,
          shadowOffset: { width: 0, height: 14 },
        }
      : {}),
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
  brandLogoLg: { width: 176, height: 52, marginBottom: 8 },
  muted: { color: MUTED, fontSize: 13, lineHeight: 19, fontFamily: FONT_SANS },
  countMuted: { color: MUTED, fontSize: 13, fontFamily: FONT_SANS },

  // Header
  topBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 18, paddingTop: 14, paddingBottom: 12, backgroundColor: BG,
  },
  headerLogo: { width: 142, height: 38 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerIconBtn: {
    width: 38, height: 38, borderRadius: 19, backgroundColor: SURFACE,
    borderWidth: 1, borderColor: LINE, alignItems: 'center', justifyContent: 'center',
  },
  headerIconBtnActive: { backgroundColor: BRAND, borderColor: BRAND },
  headerDot: {
    position: 'absolute', top: 7, right: 7, width: 7, height: 7,
    borderRadius: 4, backgroundColor: '#C83B4A', borderWidth: 1, borderColor: WHITE,
  },
  headerCartBadge: {
    position: 'absolute', top: -4, right: -4, minWidth: 17, height: 17,
    borderRadius: 9, backgroundColor: '#C83B4A', alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: 4, borderWidth: 1.5, borderColor: WHITE,
  },
  headerCartBadgeText: { color: WHITE, fontSize: 9.5, fontWeight: '700', fontFamily: FONT_SANS },
  topBarCompact: {
    flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between',
    paddingHorizontal: 18, paddingTop: 18, paddingBottom: 10,
  },
  pageTitle: { fontSize: 27, fontWeight: '500', color: INK, fontFamily: FONT_SERIF, letterSpacing: -0.3 },

  // Search bar
  searchRow: { paddingHorizontal: 18, marginBottom: 14 },
  searchBox: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: SURFACE,
    borderRadius: 999, borderWidth: 1, borderColor: LINE, paddingHorizontal: 16, height: 46, gap: 10,
  },
  searchInput: {
    flex: 1, fontSize: 14, color: INK, paddingVertical: 0, fontFamily: FONT_SANS,
    ...(Platform.OS === 'web' ? { outlineStyle: 'none' } : {}),
  },

  // Hero card
  heroCard: {
    marginHorizontal: 18, height: 286, borderRadius: 24, overflow: 'hidden',
    backgroundColor: BRAND_DEEP, justifyContent: 'space-between',
  },
  heroImg: { position: 'absolute', width: '100%', height: '100%', resizeMode: 'cover' },
  heroScrim: { position: 'absolute', width: '100%', height: '100%', backgroundColor: 'rgba(22, 13, 46, 0.48)' },
  heroTopRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 18, paddingTop: 18,
  },
  heroLogo: { width: 96, height: 26 },
  heroBadge: {
    backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 999,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.32)',
    paddingHorizontal: 10, paddingVertical: 5,
  },
  heroBadgeText: { color: WHITE, fontSize: 9.5, fontWeight: '700', letterSpacing: 1.3, fontFamily: FONT_SANS },
  heroBottom: { paddingHorizontal: 20, paddingBottom: 20 },
  heroTitle: { color: WHITE, fontSize: 32, lineHeight: 36, fontFamily: FONT_SERIF, fontWeight: '500' },
  heroSub: { color: 'rgba(255,255,255,0.9)', fontSize: 12.5, lineHeight: 18, marginTop: 6, maxWidth: '88%', fontFamily: FONT_SANS },
  heroActionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 16 },
  heroCta: { backgroundColor: WHITE, borderRadius: 999, paddingVertical: 10, paddingHorizontal: 20 },
  heroCtaText: { color: BRAND, fontSize: 12.5, fontWeight: '700', fontFamily: FONT_SANS },
  heroCtaLight: { backgroundColor: WHITE, borderRadius: 999, paddingVertical: 9, paddingHorizontal: 18, alignSelf: 'flex-start', marginTop: 14 },
  heroCtaLightText: { color: BRAND, fontSize: 12, fontWeight: '700', fontFamily: FONT_SANS },
  dotRow: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.45)' },
  dotActive: { width: 20, backgroundColor: WHITE },

  // Trust strip
  trustStrip: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    marginHorizontal: 18, marginTop: 14, paddingVertical: 10,
    backgroundColor: LAVENDER_SOFT, borderRadius: 12,
  },
  trustItem: { fontSize: 10.5, fontWeight: '600', color: BRAND, fontFamily: FONT_SANS },
  trustDot: { fontSize: 12, color: LAVENDER },

  wsBanner: {
    marginHorizontal: 18, marginTop: 12, backgroundColor: LAVENDER_SOFT,
    borderWidth: 1, borderColor: '#DDD5EC', borderRadius: 12, paddingVertical: 9, paddingHorizontal: 12,
  },
  wsBannerText: { color: BRAND, fontSize: 12, fontWeight: '600', fontFamily: FONT_SANS },

  // Sections
  sectionHead: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 18, marginTop: 24, marginBottom: 12,
  },
  sectionTitle: { fontSize: 21, color: INK, fontFamily: FONT_SERIF, fontWeight: '500', letterSpacing: -0.2 },
  sectionSub: { fontSize: 11.5, color: MUTED, marginTop: 2, fontFamily: FONT_SANS },
  seeAllPill: {
    backgroundColor: SURFACE, borderRadius: 999, borderWidth: 1, borderColor: LINE,
    paddingHorizontal: 11, paddingVertical: 6,
  },
  seeAllText: { fontSize: 11.5, color: BRAND, fontWeight: '600', fontFamily: FONT_SANS },
  sectionMini: { fontSize: 10, letterSpacing: 1.6, color: LAVENDER, fontWeight: '700', marginBottom: 8, fontFamily: FONT_SANS },

  // Category Collection tiles (unified seamless white canvas + soft elevation)
  catGrid: { flexDirection: 'row', paddingHorizontal: 18, gap: 10 },
  catItem: { flex: 1, alignItems: 'center' },
  catTile: {
    width: '100%', height: 86, borderRadius: 20, overflow: 'hidden',
    backgroundColor: WHITE, padding: 8,
    borderWidth: 1, borderColor: '#EAE6F0',
    alignItems: 'center', justifyContent: 'center',
    ...(Platform.OS === 'web'
      ? { boxShadow: '0 4px 14px rgba(56, 32, 124, 0.06)' }
      : { shadowColor: BRAND_DEEP, shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 2 }),
  },
  catImg: { width: '100%', height: '100%' },
  catLabel: {
    fontSize: 12, color: INK, fontWeight: '600',
    marginTop: 8, textAlign: 'center', fontFamily: FONT_SANS, letterSpacing: 0.1,
  },

  // Editorial quote block
  editorialQuote: {
    marginHorizontal: 18, marginTop: 24, paddingVertical: 20, paddingHorizontal: 18,
    backgroundColor: STONE, borderRadius: 20, alignItems: 'center',
  },
  quoteEyebrow: { fontSize: 9.5, letterSpacing: 2.5, color: BRAND, fontWeight: '700', fontFamily: FONT_SANS },
  quoteTitle: { fontSize: 22, color: INK, fontFamily: FONT_SERIF, textAlign: 'center', marginTop: 6 },
  quoteSub: { fontSize: 12.5, color: MUTED, textAlign: 'center', marginTop: 6, lineHeight: 18, fontFamily: FONT_SANS },

  // Product Cards (strict horizontal alignment; no flex: 0 on web)
  card: {
    backgroundColor: WHITE, borderRadius: 18, borderWidth: 1, borderColor: LINE,
    overflow: 'hidden', width: '100%',
    ...(Platform.OS === 'web'
      ? { boxShadow: '0 4px 14px rgba(56,32,124,0.05)' }
      : { shadowColor: BRAND_DEEP, shadowOpacity: 0.05, shadowRadius: 8, shadowOffset: { width: 0, height: 3 } }),
  },
  cardHorizontal: { width: 178, flexShrink: 0, flexGrow: 0 },
  cardImgWrap: { position: 'relative', backgroundColor: '#F8F7F4', width: '100%', height: 162 },
  cardImg: { width: '100%', height: '100%', resizeMode: 'cover' },
  wishFloat: {
    position: 'absolute', top: 9, right: 9, width: 30, height: 30, borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.95)', alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: 'rgba(0,0,0,0.05)',
  },
  moqPill: {
    position: 'absolute', top: 9, left: 9, backgroundColor: BRAND,
    borderRadius: 999, paddingHorizontal: 8, paddingVertical: 4,
  },
  moqPillText: { color: WHITE, fontSize: 9.5, fontWeight: '700', letterSpacing: 0.5, fontFamily: FONT_SANS },
  featuredPill: {
    position: 'absolute', top: 9, left: 9, backgroundColor: 'rgba(255,255,255,0.92)',
    borderRadius: 999, paddingHorizontal: 8, paddingVertical: 4,
  },
  featuredPillText: { color: BRAND, fontSize: 9, fontWeight: '700', letterSpacing: 0.8, fontFamily: FONT_SANS },
  cardBody: { padding: 11 },
  cardCat: { color: LAVENDER, fontSize: 9.5, letterSpacing: 1.1, fontWeight: '700', fontFamily: FONT_SANS },
  cardName: { color: INK, fontSize: 13.5, fontWeight: '500', marginTop: 4, height: 36, lineHeight: 18, fontFamily: FONT_SERIF },
  cardDivider: { height: 1, backgroundColor: LINE, marginVertical: 9 },
  cardFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  cardPrice: { color: INK, fontSize: 13, fontWeight: '700', fontFamily: FONT_SANS },
  cardSub: { color: MUTED, fontSize: 10, fontFamily: FONT_SANS },
  addPill: { backgroundColor: BRAND, borderRadius: 999, paddingVertical: 6, paddingHorizontal: 11 },
  addPillText: { color: WHITE, fontSize: 11, fontWeight: '600', fontFamily: FONT_SANS },

  // Symmetrical 2-column grid
  gridContainer: { paddingHorizontal: 18, gap: 12 },
  gridRow: { flexDirection: 'row', gap: 12, alignItems: 'stretch' },

  // Editorial banner
  editorialCard: {
    marginHorizontal: 18, marginTop: 22, height: 188, borderRadius: 22, overflow: 'hidden',
    backgroundColor: BRAND_DEEP,
  },
  editorialImg: { position: 'absolute', width: '100%', height: '100%', resizeMode: 'cover' },
  editorialScrim: { position: 'absolute', width: '100%', height: '100%', backgroundColor: 'rgba(24, 14, 52, 0.5)' },
  editorialOverlay: { flex: 1, justifyContent: 'center', padding: 22 },
  editorialEyebrow: { color: '#E8E0F7', fontSize: 10, letterSpacing: 2, fontWeight: '700', fontFamily: FONT_SANS },
  editorialTitle: { color: WHITE, fontSize: 24, lineHeight: 29, fontFamily: FONT_SERIF, marginTop: 6, maxWidth: '82%' },

  // Coming soon duo
  comingRow: { flexDirection: 'row', gap: 12, paddingHorizontal: 18 },
  comingCard: { flex: 1, height: 170, borderRadius: 18, overflow: 'hidden', backgroundColor: BRAND_DEEP },
  comingImg: { position: 'absolute', width: '100%', height: '100%', resizeMode: 'cover' },
  comingScrim: { position: 'absolute', width: '100%', height: '100%', backgroundColor: 'rgba(18, 12, 36, 0.48)' },
  comingBody: { flex: 1, justifyContent: 'flex-end', padding: 14 },
  comingTag: { color: '#E6DDF7', fontSize: 9, fontWeight: '700', letterSpacing: 1.4, fontFamily: FONT_SANS },
  comingTitle: { color: WHITE, fontSize: 18, fontFamily: FONT_SERIF, marginTop: 2 },
  comingSub: { color: 'rgba(255,255,255,0.85)', fontSize: 11.5, fontFamily: FONT_SANS },

  // Brand footer
  brandFooter: {
    marginHorizontal: 18, marginTop: 26, borderRadius: 22, backgroundColor: BRAND,
    paddingVertical: 26, paddingHorizontal: 20, alignItems: 'center',
  },
  footerLogo: { width: 146, height: 38, marginBottom: 8 },
  footerTag: { color: WHITE, fontSize: 12, fontWeight: '600', letterSpacing: 1, fontFamily: FONT_SANS },
  footerSub: { color: 'rgba(255,255,255,0.78)', fontSize: 11, marginTop: 6, textAlign: 'center', fontFamily: FONT_SANS },

  // Chips
  catScrollWrap: { paddingBottom: 10 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  chip: { paddingVertical: 8, paddingHorizontal: 16, borderRadius: 999, backgroundColor: SURFACE, borderWidth: 1, borderColor: LINE },
  chipOn: { backgroundColor: BRAND, borderColor: BRAND },
  chipText: { fontSize: 12.5, color: INK, fontWeight: '500', fontFamily: FONT_SANS },
  chipTextOn: { color: WHITE, fontWeight: '600' },

  // Sub-screens
  screenHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 18, paddingTop: 12, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: LINE,
  },
  circleNav: {
    width: 38, height: 38, borderRadius: 19, backgroundColor: SURFACE,
    borderWidth: 1, borderColor: LINE, alignItems: 'center', justifyContent: 'center',
  },
  circleNavText: { fontSize: 20, color: INK, lineHeight: 22 },
  screenTitle: { fontSize: 17, fontWeight: '500', color: INK, fontFamily: FONT_SERIF },
  padScroll: { padding: 18, paddingBottom: 32 },

  // Product detail
  detailImgWrap: { borderRadius: 22, overflow: 'hidden', backgroundColor: '#F8F7F4', width: '100%', height: 340, borderWidth: 1, borderColor: LINE },
  detailImg: { width: '100%', height: '100%', resizeMode: 'cover' },
  detailThumbWrap: { borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: LINE },
  detailThumb: { width: 64, height: 64, backgroundColor: SURFACE },
  detailMetaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 16 },
  softTag: { backgroundColor: LAVENDER_SOFT, paddingHorizontal: 11, paddingVertical: 4, borderRadius: 999 },
  softTagText: { color: BRAND, fontSize: 10, fontWeight: '700', letterSpacing: 1, fontFamily: FONT_SANS },
  stockText: { fontSize: 12, fontWeight: '600', fontFamily: FONT_SANS },
  detailName: { fontSize: 25, color: INK, marginTop: 10, lineHeight: 30, fontFamily: FONT_SERIF },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10, marginTop: 8 },
  detailPrice: { fontSize: 22, fontWeight: '700', color: BRAND, fontFamily: FONT_SANS },
  retailStrike: { fontSize: 13, color: MUTED, textDecorationLine: 'line-through', fontFamily: FONT_SANS },
  wholesaleNote: { backgroundColor: LAVENDER_SOFT, borderRadius: 12, padding: 11, marginTop: 10 },
  wholesaleNoteText: { color: BRAND, fontSize: 12.5, fontWeight: '600', fontFamily: FONT_SANS },
  perkRow: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: SURFACE, borderRadius: 14,
    borderWidth: 1, borderColor: LINE, paddingVertical: 12, marginTop: 14,
  },
  perkItem: { flex: 1, alignItems: 'center', gap: 4 },
  perkIcon: { color: BRAND, fontSize: 12 },
  perkText: { color: INK, fontSize: 10.5, textAlign: 'center', lineHeight: 14, fontWeight: '500', fontFamily: FONT_SANS },
  perkSep: { width: 1, height: 28, backgroundColor: LINE },
  detailDesc: { color: MUTED, fontSize: 13.5, lineHeight: 22, marginTop: 14, fontFamily: FONT_SANS },

  // Buttons & inputs
  primaryBtnWide: {
    backgroundColor: BRAND, borderRadius: 999, paddingVertical: 15,
    alignItems: 'center', justifyContent: 'center', marginTop: 16,
  },
  primaryBtnText: { color: WHITE, fontSize: 14, fontWeight: '600', letterSpacing: 0.4, fontFamily: FONT_SANS },
  secondaryBtnWide: {
    backgroundColor: SURFACE, borderRadius: 999, borderWidth: 1, borderColor: LINE,
    paddingVertical: 14, alignItems: 'center', justifyContent: 'center', marginTop: 10,
  },
  secondaryBtnText: { color: INK, fontSize: 14, fontWeight: '600', fontFamily: FONT_SANS },
  formCard: { backgroundColor: SURFACE, borderRadius: 20, padding: 16, borderWidth: 1, borderColor: LINE },
  input: {
    backgroundColor: WHITE, color: INK, borderRadius: 12, borderWidth: 1, borderColor: LINE,
    paddingHorizontal: 14, paddingVertical: 13, fontSize: 14, marginBottom: 10, fontFamily: FONT_SANS,
  },
  fieldLabel: { fontSize: 13, fontWeight: '700', color: INK, marginTop: 14, marginBottom: 8, fontFamily: FONT_SANS },
  linkText: { color: BRAND, fontSize: 13.5, fontWeight: '600', fontFamily: FONT_SANS },

  // Auth
  authHero: { alignItems: 'center', paddingVertical: 18, marginBottom: 12 },
  authTitle: { fontSize: 24, fontFamily: FONT_SERIF, color: INK, marginTop: 6 },
  authSub: { color: MUTED, fontSize: 13, textAlign: 'center', marginTop: 6, lineHeight: 19, paddingHorizontal: 8, fontFamily: FONT_SANS },

  // Cart & checkout
  cartCard: {
    flexDirection: 'row', gap: 12, padding: 12, borderRadius: 18,
    borderWidth: 1, borderColor: LINE, backgroundColor: WHITE, marginBottom: 12,
  },
  cartThumb: { width: 84, height: 84, borderRadius: 14, backgroundColor: SURFACE },
  cartName: { color: INK, fontSize: 14.5, fontFamily: FONT_SERIF, lineHeight: 19, marginBottom: 4 },
  qtyRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 },
  qtyWrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: SURFACE, borderRadius: 999, padding: 2, borderWidth: 1, borderColor: LINE },
  qtyBtn: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: WHITE },
  qtyText: { minWidth: 26, textAlign: 'center', fontWeight: '600', color: INK, fontSize: 13, fontFamily: FONT_SANS },
  removeText: { color: MUTED, fontSize: 12.5, textDecorationLine: 'underline', fontFamily: FONT_SANS },
  summaryCard: { backgroundColor: SURFACE, borderRadius: 18, padding: 16, marginTop: 6, borderWidth: 1, borderColor: LINE },
  line: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: LINE },
  lineVal: { color: INK, fontSize: 13.5, fontWeight: '600', fontFamily: FONT_SANS },
  totalLabel: { color: INK, fontSize: 15, fontWeight: '700', fontFamily: FONT_SANS },
  totalVal: { color: BRAND, fontSize: 17, fontWeight: '700', fontFamily: FONT_SANS },
  warnCard: { backgroundColor: LAVENDER_SOFT, borderRadius: 14, padding: 12, marginBottom: 12 },
  warnText: { color: BRAND, fontSize: 13, fontWeight: '600', fontFamily: FONT_SANS },
  payOption: { borderRadius: 14, borderWidth: 1, borderColor: LINE, padding: 14, marginBottom: 8, backgroundColor: WHITE },
  payOn: { borderColor: BRAND, backgroundColor: LAVENDER_SOFT },
  payTitle: { color: INK, fontSize: 14, fontWeight: '600', marginBottom: 2, fontFamily: FONT_SANS },

  // Orders & Profile
  orderCard: { borderRadius: 18, borderWidth: 1, borderColor: LINE, padding: 16, marginBottom: 12, backgroundColor: WHITE },
  orderHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  orderNo: { color: INK, fontSize: 14.5, fontWeight: '700', fontFamily: FONT_SANS },
  statusPill: { backgroundColor: LAVENDER_SOFT, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  statusText: { color: BRAND, fontSize: 10, fontWeight: '700', letterSpacing: 0.6, fontFamily: FONT_SANS },
  profileCard: {
    flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16,
    borderRadius: 20, backgroundColor: SURFACE, borderWidth: 1, borderColor: LINE,
  },
  profileHeroCard: {
    alignItems: 'center', padding: 22, borderRadius: 22,
    backgroundColor: SURFACE, borderWidth: 1, borderColor: LINE,
  },
  avatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: BRAND, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: WHITE, fontSize: 20, fontWeight: '700', fontFamily: FONT_SANS },
  profileName: { fontSize: 18, color: INK, fontFamily: FONT_SERIF },
  rolePill: { alignSelf: 'flex-start', backgroundColor: LAVENDER_SOFT, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3, marginTop: 6 },
  rolePillText: { fontSize: 9.5, fontWeight: '700', color: BRAND, letterSpacing: 0.8, fontFamily: FONT_SANS },
  menuRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingVertical: 16, paddingHorizontal: 16, borderRadius: 14, backgroundColor: WHITE,
    marginTop: 10, borderWidth: 1, borderColor: LINE,
  },
  menuRowText: { fontSize: 14.5, fontWeight: '600', color: INK, fontFamily: FONT_SANS },
  menuArrow: { fontSize: 20, color: BRAND },
  infoCard: { backgroundColor: SURFACE, borderRadius: 16, padding: 16, marginTop: 20, gap: 4, borderWidth: 1, borderColor: LINE },

  // Empty state
  emptyBox: { alignItems: 'center', paddingVertical: 44, paddingHorizontal: 24, gap: 6 },
  emptyIcon: { fontSize: 28, color: LAVENDER, marginBottom: 4 },
  emptyTitle: { fontSize: 20, color: INK, fontFamily: FONT_SERIF },

  // Floating frosted-glass bottom pill (auto-fades on scroll down, returns on scroll up)
  tabBar: {
    position: 'absolute', left: 16, right: 16, bottom: 14,
    flexDirection: 'row', alignItems: 'center',
    borderRadius: 30,
    padding: 6, gap: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.88)',
    borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.92)',
    ...(Platform.OS === 'web'
      ? {
          backdropFilter: 'blur(18px)',
          WebkitBackdropFilter: 'blur(18px)',
          boxShadow: '0 10px 30px rgba(56, 32, 124, 0.14), 0 2px 6px rgba(0, 0, 0, 0.05)',
        }
      : {
          shadowColor: BRAND_DEEP,
          shadowOpacity: 0.14,
          shadowRadius: 18,
          shadowOffset: { width: 0, height: 8 },
          elevation: 8,
        }),
  },
  tabBtn: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    ...(Platform.OS === 'web' ? { outlineStyle: 'none' } : {}),
  },
  tabPill: {
    width: '100%', height: 48,
    alignItems: 'center', justifyContent: 'center',
    borderRadius: 24, gap: 2,
  },
  tabIconWrap: { position: 'relative', alignItems: 'center', justifyContent: 'center', width: 28, height: 22 },
  tabIcon: { fontSize: 18, color: MUTED },
  tabIconActive: { color: BRAND, fontWeight: '700' },
  tabLabel: { fontSize: 10.5, color: MUTED, fontWeight: '500', fontFamily: FONT_SANS },
  tabLabelActive: { color: BRAND, fontWeight: '700' },
  bagBadge: {
    position: 'absolute', top: -3, right: -5, minWidth: 16, height: 16,
    borderRadius: 8, backgroundColor: BRAND, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4,
  },
  bagBadgeText: { color: WHITE, fontSize: 9.5, fontWeight: '700', fontFamily: FONT_SANS },

  // Toast
  toastWrap: { position: 'absolute', left: 0, right: 0, bottom: 74, alignItems: 'center' },
  toastPill: { backgroundColor: BRAND, borderRadius: 999, paddingVertical: 9, paddingHorizontal: 18, maxWidth: '88%' },
  toastText: { color: WHITE, fontSize: 12.5, fontWeight: '600', fontFamily: FONT_SANS },

  // Dedicated Wholesaler Portal styles
  wsHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 14, paddingTop: 14, paddingBottom: 12,
    backgroundColor: WHITE, borderBottomWidth: 1, borderBottomColor: LINE, gap: 8,
  },
  wsLogo: { width: 118, height: 30 },
  wsCompany: { fontSize: 9.5, letterSpacing: 1.1, color: LAVENDER, fontWeight: '700', marginTop: 2, fontFamily: FONT_SANS },
  wsLogoutBtn: {
    paddingHorizontal: 11, paddingVertical: 8, borderRadius: 999,
    backgroundColor: SURFACE, borderWidth: 1, borderColor: LINE,
  },
  wsLogoutText: { fontSize: 11.5, fontWeight: '600', color: INK, fontFamily: FONT_SANS },
  wsKpiRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 14, paddingTop: 12 },
  wsKpiCard: {
    flex: 1, backgroundColor: WHITE, borderRadius: 14, borderWidth: 1, borderColor: LINE,
    paddingVertical: 11, paddingHorizontal: 8, alignItems: 'center',
  },
  wsKpiVal: { fontSize: 14.5, fontWeight: '700', color: BRAND, fontFamily: FONT_SANS },
  wsKpiLabel: { fontSize: 9, letterSpacing: 0.9, color: MUTED, fontWeight: '700', marginTop: 2, fontFamily: FONT_SANS },
  wsTabRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 14, paddingVertical: 12 },
  wsTabBtn: {
    flex: 1, paddingVertical: 10, borderRadius: 999, backgroundColor: WHITE,
    borderWidth: 1, borderColor: LINE, alignItems: 'center',
  },
  wsTabBtnOn: { backgroundColor: BRAND, borderColor: BRAND },
  wsTabText: { fontSize: 12, fontWeight: '600', color: INK, fontFamily: FONT_SANS },
  wsTabTextOn: { color: WHITE },
  wsTableHead: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 22, paddingBottom: 6,
  },
  wsColHead: { fontSize: 9.5, letterSpacing: 1.1, color: MUTED, fontWeight: '700', fontFamily: FONT_SANS },
  wsRowCard: {
    backgroundColor: WHITE, borderRadius: 14, borderWidth: 1, borderColor: LINE, padding: 10,
  },
  wsRowTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  wsThumb: { width: 44, height: 44, borderRadius: 9, backgroundColor: SURFACE },
  wsItemName: { fontSize: 12, fontWeight: '600', color: INK, lineHeight: 15, fontFamily: FONT_SERIF },
  wsItemSub: { fontSize: 10.5, color: MUTED, marginTop: 2, fontFamily: FONT_SANS },
  wsRate: { fontSize: 12, fontWeight: '700', color: BRAND, fontFamily: FONT_SANS },
  wsRetail: { fontSize: 10, color: MUTED, textDecorationLine: 'line-through', fontFamily: FONT_SANS },
  wsMoqChip: {
    alignSelf: 'flex-start', backgroundColor: LAVENDER_SOFT, borderRadius: 999,
    paddingHorizontal: 7, paddingVertical: 2, marginTop: 3,
  },
  wsMoqText: { fontSize: 9, fontWeight: '700', color: BRAND, fontFamily: FONT_SANS },
  wsStockCtrl: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  wsStockInput: {
    width: 48, height: 30, backgroundColor: SURFACE, borderRadius: 8,
    borderWidth: 1, borderColor: LINE, textAlign: 'center', fontSize: 12, color: INK, paddingVertical: 0,
    ...(Platform.OS === 'web' ? { outlineStyle: 'none' } : {}),
  },
  wsStockSaveBtn: {
    height: 30, paddingHorizontal: 9, borderRadius: 8, backgroundColor: BRAND,
    alignItems: 'center', justifyContent: 'center',
  },
  wsStockSaveText: { color: WHITE, fontSize: 10.5, fontWeight: '700', fontFamily: FONT_SANS },
  wsOrderBtn: {
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999,
    backgroundColor: LAVENDER_SOFT, borderWidth: 1, borderColor: '#DDD5EC',
  },
  wsOrderBtnText: { color: BRAND, fontSize: 10, fontWeight: '700', fontFamily: FONT_SANS },
});
