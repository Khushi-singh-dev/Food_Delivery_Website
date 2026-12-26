import { createContext, useContext, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  CircleAlert,
  ClipboardList,
  Clock3,
  Heart,
  ImagePlus,
  LogIn,
  LogOut,
  Leaf,
  LoaderCircle,
  Mail,
  MapPin,
  Menu,
  Minus,
  PackageCheck,
  Pencil,
  Phone,
  Plus,
  Search,
  Settings2,
  ShoppingBag,
  Sparkles,
  Star,
  Store,
  Trash2,
  Truck,
  UserRound,
  X,
} from "lucide-react";
import { Link, NavLink, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { filterMenuItems, normalizeMenuItem, resolveFavoriteItems } from "./catalog.js";
import { firebaseConfigured } from "./firebase-config.js";
import { paneerImage, pizzaImage, sampleDishes } from "./menu-data.js";
import { AuthProvider, useAuth } from "./auth.jsx";
import {
  createAccount,
  resendVerificationEmail,
  saveDeliverySettings,
  saveMenuItem,
  saveRestaurant,
  sendPasswordReset,
  signIn,
  signInWithGoogle,
  signOutAccount,
  subscribeToDeliverySettings,
  subscribeToFavorites,
  subscribeToMenu,
  subscribeToAdminMenu,
  subscribeToAdminRestaurants,
  subscribeToRestaurants,
  subscribeToReviews,
  toggleFavorite,
} from "./firebase.js";

const CartContext = createContext(null);
const sampleRestaurants = [
  {
    id: "yumlicious-kitchen",
    name: "yumLicious kitchen",
    cuisine: "Neighbourhood favourites",
    description: "A sample kitchen for the preview menu.",
    deliveryTime: "20–35 min",
    areas: ["Mumbai"],
    available: true,
  },
];
const sampleDeliverySettings = {
  enabled: false,
  deliveryAreas: ["Mumbai"],
  deliveryFee: 30,
  freeDeliveryAbove: 399,
  minimumOrder: 0,
  currency: "INR",
};

function readSavedCart() {
  const savedCart = readStoredJson("yumlicious-cart", []);
  if (!Array.isArray(savedCart)) {
    console.error("Saved basket data is invalid.");
    return [];
  }
  const restoredCart = savedCart.map((item) => {
    const sample = sampleDishes.find((dish) => dish.id === item?.id);
    return sample ? { ...sample, ...item } : item;
  }).filter((item) =>
    item &&
    typeof item.id === "string" &&
    typeof item.name === "string" &&
    typeof item.image === "string" &&
    Number.isFinite(item.price) &&
    Number.isFinite(item.quantity) &&
    item.quantity > 0,
  );
  if (restoredCart.length !== savedCart.length) {
    console.error("Some saved basket items could not be restored.");
  }
  return restoredCart;
}

function readStoredJson(key, fallback) {
  const serialized = localStorage.getItem(key);
  if (serialized === null) return fallback;
  try {
    return JSON.parse(serialized);
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    console.error(`Could not parse ${key} from local storage.`, error);
    return fallback;
  }
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}

function AppContent() {
  const { profile, isAdmin, refreshAccount } = useAuth();
  const [cart, setCart] = useState(readSavedCart);
  const [notice, setNotice] = useState("");
  const [menuItems, setMenuItems] = useState(firebaseConfigured ? [] : sampleDishes);
  const [catalogStatus, setCatalogStatus] = useState(firebaseConfigured ? "loading" : "demo");
  const [catalogMessage, setCatalogMessage] = useState("");
  const [restaurants, setRestaurants] = useState(firebaseConfigured ? [] : sampleRestaurants);
  const [deliverySettings, setDeliverySettings] = useState(firebaseConfigured ? null : sampleDeliverySettings);

  useEffect(() => {
    if (!firebaseConfigured) return undefined;
    const unsubscribe = [];
    setCatalogStatus("loading");
    unsubscribe.push(subscribeToMenu(
      (items, invalidItemIds) => {
        setMenuItems(items);
        setCart((current) => current.map((item) => {
          const latest = items.find((menuItem) => menuItem.id === item.id);
          return latest ? { ...latest, quantity: item.quantity } : item;
        }));
        setCatalogStatus(items.length ? "live" : "empty");
        setCatalogMessage(
          invalidItemIds.length
            ? `${invalidItemIds.length} live menu item(s) were skipped because required details are missing.`
            : "",
        );
      },
      (error) => {
        console.error("Could not load the Firebase menu.", error);
        setMenuItems(sampleDishes);
        setCatalogStatus("error");
        setCatalogMessage("The live menu could not be loaded. Showing the sample preview instead.");
      },
    ));
    unsubscribe.push(subscribeToRestaurants(
      setRestaurants,
      (error) => {
        console.error("Could not load restaurants.", error);
        setRestaurants([]);
      },
    ));
    unsubscribe.push(subscribeToDeliverySettings(
      setDeliverySettings,
      (error) => {
        console.error("Could not load delivery settings.", error);
        setDeliverySettings(null);
      },
    ));

    return () => {
      unsubscribe.forEach((stop) => stop());
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem("yumlicious-cart", JSON.stringify(cart));
    } catch (error) {
      console.error("Could not save the basket to local storage.", error);
      setNotice("Your basket could not be saved in this browser.");
    }
  }, [cart]);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = window.setTimeout(() => setNotice(""), 2600);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const cartCount = cart.reduce((count, item) => count + item.quantity, 0);
  const cartTotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

  function changeQuantity(id, amount, dish) {
    setCart((current) => {
      const match = current.find((item) => item.id === id);
      if (!match && amount > 0) {
        return dish ? [...current, { ...dish, quantity: amount }] : current;
      }
      return current
        .map((item) =>
          item.id === id
            ? { ...item, ...(dish ?? {}), quantity: item.quantity + amount }
            : item,
        )
        .filter((item) => item.quantity > 0);
    });
  }

  function clearCart() {
    setCart([]);
  }

  return (
    <CartContext.Provider value={{ cart, cartCount, cartTotal, changeQuantity, clearCart }}>
      <SiteLayout notice={notice} deliverySettings={deliverySettings}>
        <Routes>
          <Route path="/" element={<HomePage menuItems={menuItems} restaurants={restaurants} deliverySettings={deliverySettings} catalogStatus={catalogStatus} catalogMessage={catalogMessage} setNotice={setNotice} />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/cart" element={<CartPage deliverySettings={deliverySettings} />} />
          <Route path="/checkout" element={<CheckoutPage deliverySettings={deliverySettings} setNotice={setNotice} />} />
          <Route path="/orders" element={<OrdersPage />} />
          <Route path="/contact" element={<ContactPage setNotice={setNotice} />} />
          <Route path="/account" element={<AccountPage setNotice={setNotice} refreshAccount={refreshAccount} />} />
          <Route path="/favorites" element={<FavoritesPage menuItems={menuItems} setNotice={setNotice} />} />
          <Route path="/admin" element={<AdminPage menuItems={menuItems} restaurants={restaurants} deliverySettings={deliverySettings} setNotice={setNotice} refreshAccount={refreshAccount} />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </SiteLayout>
    </CartContext.Provider>
  );
}

function SiteLayout({ children, notice, deliverySettings }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const { cartCount } = useContext(CartContext);
  const { user, profile, isAdmin } = useAuth();
  const navItems = [
    { to: "/", label: "Home", end: true },
    { to: "/about", label: "Our story" },
    { to: "/orders", label: "Orders" },
    { to: "/contact", label: "Contact" },
  ];
  if (isAdmin) navItems.push({ to: "/admin", label: "Admin" });

  function closeMenu() {
    setMenuOpen(false);
  }

  return (
    <>
      <div className="topline">
        <span><Sparkles size={14} /> Good food, good mood.</span>
        <span className="topline-location"><MapPin size={14} /> {deliverySettings?.enabled && deliverySettings.deliveryAreas?.length ? `Preview areas: ${deliverySettings.deliveryAreas.slice(0, 2).join(", ")}` : "Menu preview"} <ChevronDown size={14} /></span>
      </div>
      <header className="site-header">
        <Link className="brand" to="/" onClick={closeMenu} aria-label="yumLicious home">
          <span className="brand-mark">y<span>.</span></span>
          <span>yum<span className="brand-accent">Licious</span></span>
        </Link>
        <button className="mobile-toggle" type="button" onClick={() => setMenuOpen(!menuOpen)} aria-label={menuOpen ? "Close menu" : "Open menu"} aria-expanded={menuOpen}>
          {menuOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
        <nav className={`main-nav${menuOpen ? " is-open" : ""}`} aria-label="Main navigation">
          {navItems.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} onClick={closeMenu}>
              {item.label}
            </NavLink>
          ))}
          <Link className="nav-cart" to="/cart" onClick={closeMenu}>
            <ShoppingBag size={18} /> <span>Basket</span>
            {cartCount > 0 && <span className="cart-badge">{cartCount}</span>}
          </Link>
          <Link className="nav-account" to="/account" onClick={closeMenu} aria-label={user ? "My account" : "Sign in"}>
            {user ? <UserRound size={17} /> : <LogIn size={17} />}
            <span>{user ? (profile?.displayName?.split(" ")[0] || "Account") : "Sign in"}</span>
          </Link>
        </nav>
      </header>
      <div className="preview-banner" role="note">Preview site — menu and account data use Firebase. Checkout is local-only; no restaurant receives orders and no delivery is provided.</div>
      <main>{children}</main>
      <SiteFooter />
      {notice && <div className="toast" role="status"><Check size={18} />{notice}</div>}
    </>
  );
}

function HomePage({ menuItems, restaurants, deliverySettings, catalogStatus, catalogMessage, setNotice }) {
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const { user } = useAuth();
  const showSamplePreview = catalogStatus === "demo" || catalogStatus === "empty" || catalogStatus === "error";
  const visibleMenuItems = showSamplePreview && menuItems.length === 0 ? sampleDishes : menuItems;
  const visibleRestaurants = showSamplePreview && restaurants.length === 0 ? sampleRestaurants : restaurants;
  const restaurantNames = useMemo(
    () => new Map(visibleRestaurants.map((restaurant) => [restaurant.id, restaurant.name])),
    [visibleRestaurants],
  );
  const dishesWithRestaurants = useMemo(
    () => visibleMenuItems.map((dish) => ({
      ...dish,
      restaurantName: restaurantNames.get(dish.restaurantId) ?? "",
    })),
    [visibleMenuItems, restaurantNames],
  );
  const { favoriteIds, toggleDishFavorite } = useFavorites(user, setNotice);
  const categoryOptions = useMemo(
    () => [
      "All",
      ...(dishesWithRestaurants.some((dish) => dish.isPopular) ? ["Popular"] : []),
      ...new Set(dishesWithRestaurants.map((dish) => dish.category).filter(
        (category) => category && category.toLowerCase() !== "popular",
      )),
    ],
    [dishesWithRestaurants],
  );
  const filteredDishes = useMemo(
    () => filterMenuItems(dishesWithRestaurants, query, activeCategory),
    [dishesWithRestaurants, query, activeCategory],
  );

  useEffect(() => {
    if (!categoryOptions.includes(activeCategory)) setActiveCategory("All");
  }, [activeCategory, categoryOptions]);

  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow"><span className="eyebrow-dot" /> YOUR NEXT FAVOURITE MEAL IS HERE</span>
          <h1>Big flavour.<br /><span>Right on time.</span></h1>
          <p>Craving something good? Find your new favourite from the best local kitchens, delivered fresh to your door.</p>
          <form className="hero-search" onSubmit={(event) => { event.preventDefault(); document.getElementById("menu")?.scrollIntoView({ behavior: "smooth" }); }}>
            <Search size={20} />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Try “pizza”, “biryani”..." aria-label="Search dishes" />
            <button type="submit">Find food <ArrowRight size={17} /></button>
          </form>
          <div className="hero-perks">
            <span><Truck size={17} /> Local checkout preview only</span>
            <span><Store size={17} /> {visibleRestaurants.length} {showSamplePreview ? "sample " : "local "}{visibleRestaurants.length === 1 ? "kitchen" : "kitchens"}</span>
          </div>
        </div>
        <div className="hero-art" role="img" aria-label="Freshly prepared pizza">
          <div className="hero-image-wrap"><img src={pizzaImage} alt="Fresh cheesy pizza with herbs" /></div>
          <div className="hero-float-card"><span className="float-icon"><Clock3 size={19} /></span><span><strong>25–35 min</strong><small>Fast doorstep delivery</small></span></div>
          <div className="hero-sticker">MADE<br />WITH <span>♥</span></div>
        </div>
      </section>

      <section className="promise-strip" aria-label="Our promises">
        <div><span className="promise-icon"><Leaf size={19} /></span><span><strong>Fresh, always</strong><small>Good ingredients, better meals</small></span></div>
        <div><span className="promise-icon"><Clock3 size={19} /></span><span><strong>Right on time</strong><small>Hot food, happy arrivals</small></span></div>
        <div><span className="promise-icon"><Heart size={19} /></span><span><strong>Made with care</strong><small>Local kitchens, lots of love</small></span></div>
      </section>

      <section className="menu-section" id="menu">
        <div className="section-heading">
          <div><span className="eyebrow">A LITTLE SOMETHING FOR EVERY CRAVING</span><h2>What sounds <span>good?</span></h2></div>
          <a className="text-link" href="#menu" onClick={() => { setActiveCategory("All"); setQuery(""); }}>See full menu <ArrowRight size={17} /></a>
        </div>
        <div className="category-row" aria-label="Filter menu by category">
          {categoryOptions.map((category) => <button type="button" key={category} className={`category-pill${category === activeCategory ? " active" : ""}`} onClick={() => setActiveCategory(category)}>{category}</button>)}
        </div>
        {catalogMessage && <div className={`catalog-notice catalog-notice-${catalogStatus}`} role="status">{catalogMessage}</div>}
        {catalogStatus === "demo" && <div className="catalog-notice catalog-notice-demo" role="status">Sample menu preview. Connect Firebase to load live food images, prices, and ratings.</div>}
        {catalogStatus === "loading" && <div className="catalog-notice catalog-notice-loading" role="status">Loading the live menu…</div>}
        {catalogStatus === "empty" && <div className="catalog-notice catalog-notice-empty" role="status">No live dishes are published in Firestore yet. Sample dishes are shown below so you can try search, favourites, and your basket while you add your live menu.</div>}
        {catalogStatus === "loading" ? (
          <div className="empty-state menu-empty"><Sparkles size={28} /><h3>Finding the freshest bites</h3><p>Loading the live menu and today’s availability.</p></div>
        ) : filteredDishes.length ? (
          <div className="dish-grid">
            {filteredDishes.map((dish) => <DishCard key={dish.id} dish={dish} setNotice={setNotice} isFavorite={favoriteIds.has(dish.id)} onFavorite={() => toggleDishFavorite(dish)} />)}
          </div>
        ) : (
          <div className="empty-state menu-empty"><Search size={28} /><h3>No bites found just yet</h3><p>Try another search or choose a different category.</p><button className="button button-outline" type="button" onClick={() => { setQuery(""); setActiveCategory("All"); }}>Show everything</button></div>
        )}
      </section>

      <section className="restaurants-section" aria-labelledby="restaurants-heading">
        <div className="section-heading"><div><span className="eyebrow">LOCAL KITCHENS, GOOD PEOPLE</span><h2 id="restaurants-heading">Meet the <span>neighbourhood.</span></h2></div><span className="restaurant-count">{visibleRestaurants.length} {showSamplePreview ? "sample " : ""}{visibleRestaurants.length === 1 ? "kitchen" : "kitchens"}</span></div>
        {visibleRestaurants.length ? <div className="restaurant-grid">{visibleRestaurants.map((restaurant) => <button className="restaurant-card" type="button" key={restaurant.id} onClick={() => { setQuery(restaurant.name); setActiveCategory("All"); document.getElementById("menu")?.scrollIntoView({ behavior: "smooth" }); }}><span className="restaurant-mark"><Store size={21} /></span><span className="restaurant-card-copy"><strong>{restaurant.name}</strong><small>{restaurant.cuisine || "Kitchen favourites"}</small><small><Clock3 size={13} /> {restaurant.deliveryTime || "Delivery time varies"}</small></span><ArrowRight size={17} /></button>)}</div> : <div className="empty-state"><Store size={26} /><h3>New kitchens are coming soon</h3><p>We’ll show local restaurants here as soon as they join.</p></div>}
      </section>

      <section className="delivery-callout">
        <div><span className="eyebrow">YOUR TABLE IS WAITING</span><h2>Good things are<br /><span>just a few taps away.</span></h2><p>Pick a favourite, settle in, and let us take care of the rest.</p><Link className="button button-light" to="/cart">Go to my basket <ArrowRight size={17} /></Link></div>
        <div className="callout-sticker"><Truck size={38} /><span>Fresh to<br />your door</span></div>
      </section>
    </>
  );
}

function DishCard({ dish, setNotice, isFavorite, onFavorite }) {
  const { changeQuantity } = useContext(CartContext);
  const [reviewsOpen, setReviewsOpen] = useState(false);
  function addDish() {
    changeQuantity(dish.id, 1, dish);
    setNotice(`${dish.name} added to your basket`);
  }
  return (
    <article className="dish-card">
      <div className="dish-photo"><img src={dish.image} alt={dish.name} loading="lazy" /><span className="dish-tag">{dish.tag}</span><button className={`favorite-button${isFavorite ? " is-saved" : ""}`} type="button" aria-label={`${isFavorite ? "Remove" : "Save"} ${dish.name} ${isFavorite ? "from" : "to"} favourites`} aria-pressed={isFavorite} onClick={onFavorite}><Heart size={17} /></button></div>
      <div className="dish-content"><div className="dish-title-row"><h3>{dish.name}</h3><span className="dish-rating no-rating">Ratings paused</span></div><p>{dish.description}</p><div className="dish-meta"><span><Clock3 size={14} /> {dish.time}</span><span>{dish.restaurantName || dish.category}</span></div><div className="dish-bottom"><strong>₹{dish.price}</strong><button className="add-button" type="button" onClick={addDish}><Plus size={17} /> Add</button></div><button className="reviews-toggle" type="button" aria-expanded={reviewsOpen} onClick={() => setReviewsOpen(!reviewsOpen)}>{reviewsOpen ? "Hide reviews" : "Reviews (preview)"}</button>{reviewsOpen && <ReviewPanel dish={dish} />}</div>
    </article>
  );
}

function useFavorites(user, setNotice) {
  const [favoriteIds, setFavoriteIds] = useState(() => new Set());

  useEffect(() => {
    if (!user || !firebaseConfigured) {
      setFavoriteIds(new Set());
      return undefined;
    }

    return subscribeToFavorites(
      user.uid,
      (favorites) => setFavoriteIds(new Set(favorites.map((favorite) => favorite.id))),
      (error) => {
        console.error("Could not load saved dishes.", error);
        setNotice("Your saved dishes could not be loaded.");
      },
    );
  }, [user, setNotice]);

  async function toggleDishFavorite(dish) {
    if (!user) {
      setNotice("Sign in to save dishes to your favourites.");
      return;
    }
    const isFavorite = favoriteIds.has(dish.id);
    try {
      await toggleFavorite(user.uid, dish.id, isFavorite);
      setNotice(isFavorite ? "Removed from your favourites." : "Saved to your favourites.");
    } catch (error) {
      console.error("Could not update saved dishes.", error);
      setNotice("We couldn't update your favourites. Please try again.");
    }
  }

  return { favoriteIds, toggleDishFavorite };
}

function CartPage({ deliverySettings }) {
  const { cart, cartTotal, changeQuantity } = useContext(CartContext);
  const deliveryFee = deliverySettings?.enabled
    ? cartTotal >= (deliverySettings.freeDeliveryAbove ?? Number.POSITIVE_INFINITY)
      ? 0
      : deliverySettings.deliveryFee ?? 0
    : null;
  const orderTotal = cartTotal + (deliveryFee ?? 0);

  return (
    <PageShell eyebrow="YOUR LITTLE FEAST" title="Your basket" description="All the good stuff, in one place.">
      {cart.length === 0 ? <EmptyBasket /> : (
        <div className="cart-layout">
          <div className="cart-list">
            {cart.map((item) => <article className="cart-row" key={item.id}><img src={item.image} alt="" /><div className="cart-row-info"><h3>{item.name}</h3><p>{item.description}</p><strong>₹{item.price}</strong></div><div className="quantity-control"><button type="button" aria-label={`Remove one ${item.name}`} onClick={() => changeQuantity(item.id, -1, item)}><Minus size={15} /></button><span>{item.quantity}</span><button type="button" aria-label={`Add one ${item.name}`} onClick={() => changeQuantity(item.id, 1, item)}><Plus size={15} /></button></div><strong className="line-total">₹{item.price * item.quantity}</strong><button type="button" className="remove-item" aria-label={`Remove ${item.name}`} onClick={() => changeQuantity(item.id, -item.quantity, item)}><Trash2 size={17} /></button></article>)}
            <Link className="back-link" to="/"><ArrowLeft size={17} /> Keep exploring the menu</Link>
          </div>
          <aside className="order-summary"><h2>Order summary</h2><div className="summary-line"><span>Subtotal</span><span>₹{cartTotal}</span></div><div className="summary-line"><span>Delivery</span><span>{deliveryFee === null ? "Set at checkout" : deliveryFee === 0 ? <span className="free-delivery">Free</span> : `₹${deliveryFee}`}</span></div>{deliveryFee !== null && deliveryFee > 0 && deliverySettings?.freeDeliveryAbove && cartTotal < deliverySettings.freeDeliveryAbove && <p className="delivery-hint">Add ₹{deliverySettings.freeDeliveryAbove - cartTotal} more for free delivery.</p>}<div className="summary-total"><strong>Estimated total</strong><strong>₹{orderTotal}{deliveryFee === null ? "+" : ""}</strong></div><Link className="button button-primary checkout-button" to="/checkout">Continue to checkout <ArrowRight size={17} /></Link><p className="secure-note"><Heart size={14} /> Final delivery fee is confirmed at checkout.</p></aside>
        </div>
      )}
    </PageShell>
  );
}

function EmptyBasket() {
  return <div className="empty-state"><span className="empty-icon"><ShoppingBag size={29} /></span><h2>Your basket is taking a little break</h2><p>Add something delicious and it’ll show up right here.</p><Link className="button button-primary" to="/">Find your next favourite <ArrowRight size={17} /></Link></div>;
}

function CheckoutPage({ deliverySettings, setNotice }) {
  const { cart, cartTotal, clearCart } = useContext(CartContext);
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [orderPlaced, setOrderPlaced] = useState(false);
  const demoDelivery = deliverySettings?.enabled ? deliverySettings : sampleDeliverySettings;
  const deliveryAreas = demoDelivery.deliveryAreas;
  const deliveryFee = cartTotal >= (demoDelivery.freeDeliveryAbove ?? Number.POSITIVE_INFINITY)
    ? 0
    : demoDelivery.deliveryFee ?? 0;

  function handlePlaceOrder(event) {
    event.preventDefault();
    if (!cart.length) {
      setError("Your basket is empty. Add a dish before checking out.");
      return;
    }
    if (!user) {
      setError("Sign in before trying the local checkout demo.");
      return;
    }
    if (!user.emailVerified) {
      setError("Please verify your email before trying checkout. You can resend the link from your account.");
      return;
    }

    const data = new FormData(event.currentTarget);
    setError("");
    setSubmitting(true);
    try {
      const savedOrders = readStoredJson(`yumlicious-demo-orders:${user.uid}`, []);
      if (!Array.isArray(savedOrders)) {
        throw new Error("Local demo order history is invalid. Clear this browser's saved demo order data and retry.");
      }
      const requestId = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}`;
      const order = {
        id: `DEMO-${requestId.slice(0, 8).toUpperCase()}`,
        customer: String(data.get("name")).trim(),
        email: user.email ?? "",
        phone: String(data.get("phone")).trim(),
        address: String(data.get("address")).trim(),
        area: String(data.get("area")),
        postalCode: String(data.get("postalCode")).trim(),
        paymentMethod: "Cash on delivery (demo only)",
        status: "Demo order — not sent to a restaurant",
        items: cart.map(({ id, name, price, quantity }) => ({ id, name, price, quantity })),
        subtotal: cartTotal,
        deliveryFee,
        total: cartTotal + deliveryFee,
        placedAt: new Date().toISOString(),
        demoOnly: true,
      };
      localStorage.setItem(`yumlicious-demo-orders:${user.uid}`, JSON.stringify([order, ...savedOrders]));
      clearCart();
      setOrderPlaced(true);
      setNotice("Demo order saved in this browser only.");
    } catch (orderError) {
      console.error("Could not save the local demo order.", orderError);
      setError(orderError.message || "We couldn't save the demo order in this browser.");
    } finally {
      setSubmitting(false);
    }
  }

  if (orderPlaced) return <PageShell eyebrow="LOCAL CHECKOUT PREVIEW" title="Demo order saved." description="This preview was saved in this browser. No restaurant received it and no delivery will happen."><div className="empty-state"><span className="empty-icon"><PackageCheck size={29} /></span><h2>Thanks for trying the demo.</h2><p>Demo order history is only visible in this browser and account.</p><Link className="button button-primary" to="/orders">View demo history <ArrowRight size={17} /></Link></div></PageShell>;
  if (!cart.length) return <PageShell eyebrow="ALMOST THERE" title="Ready when you are" description="Add a dish to your basket before checkout."><EmptyBasket /></PageShell>;
  if (!user) return <PageShell eyebrow="CHECKOUT PREVIEW" title="Sign in to try the demo" description="Your basket will be right here after sign in."><div className="empty-state"><span className="empty-icon"><UserRound size={29} /></span><h2>Try a local checkout</h2><p>This is only a browser demo, not a real order.</p><Link className="button button-primary" to="/account?next=checkout">Sign in or create an account <ArrowRight size={17} /></Link></div></PageShell>;

  return (
    <PageShell eyebrow="LOCAL CHECKOUT PREVIEW" title="Try the flow." description="This saves a sample order in your browser only; the restaurant will not receive it.">
      <form className="checkout-layout" onSubmit={handlePlaceOrder}>
        <div className="checkout-form card-surface">
          <div className="catalog-notice catalog-notice-demo">DEMO ONLY — no real order is created, payment collected, or delivery arranged.</div>
          <h2>Sample delivery details</h2>
          {!user.emailVerified && <div className="catalog-notice catalog-notice-demo">Verify your email from <Link to="/account">your account</Link> before trying the checkout demo.</div>}
          <label>Full name<input name="name" autoComplete="name" defaultValue={profile?.displayName ?? user.displayName ?? ""} minLength="2" maxLength="100" placeholder="e.g. Khushi Singh" required /></label>
          <label>Phone number<input name="phone" autoComplete="tel" defaultValue={profile?.phone ?? ""} type="tel" pattern="\+?[0-9\s]{10,16}" placeholder="+91 98765 43210" required /></label>
          <label>Delivery address<textarea name="address" autoComplete="street-address" defaultValue={profile?.defaultAddress ?? ""} placeholder="House number, street, landmark" rows="3" minLength="8" maxLength="500" required /></label>
          <div className="address-grid"><label>Delivery area<select name="area" required defaultValue=""><option value="" disabled>Choose an area</option>{deliveryAreas.map((area) => <option key={area} value={area}>{area}</option>)}</select></label><label>PIN code<input name="postalCode" autoComplete="postal-code" inputMode="numeric" pattern="[0-9]{6}" maxLength="6" placeholder="400001" required /></label></div>
          <fieldset><legend>Demo payment display</legend><label className="radio-option"><input type="radio" name="payment" checked readOnly /> Cash on delivery <span>Display only — no payment is collected</span></label></fieldset>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="button button-primary checkout-submit" type="submit" disabled={submitting}>{submitting ? <><LoaderCircle className="spin" size={17} /> Saving preview…</> : <>Save demo order <ArrowRight size={17} /></>}</button>
          <p className="demo-note">Saved only to this browser; this is not connected to a restaurant.</p>
        </div>
        <aside className="order-summary"><h2>Preview total</h2>{cart.map((item) => <div className="summary-line" key={item.id}><span>{item.quantity} × {item.name}</span><span>₹{item.price * item.quantity}</span></div>)}<div className="summary-line"><span>Sample delivery</span><span>{deliveryFee === 0 ? <span className="free-delivery">Free</span> : `₹${deliveryFee}`}</span></div><div className="summary-total"><strong>Demo total</strong><strong>₹{cartTotal + deliveryFee}</strong></div></aside>
      </form>
    </PageShell>
  );
}

function OrdersPage() {
  const { user } = useAuth();
  const [orders, setOrders] = useState(() => []);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) {
      setOrders([]);
      return undefined;
    }
    setError("");
    try {
      const savedOrders = readStoredJson(`yumlicious-demo-orders:${user.uid}`, []);
      if (!Array.isArray(savedOrders)) throw new Error("Saved demo order history has an invalid format.");
      setOrders(savedOrders.filter((order) => order?.demoOnly === true && typeof order.id === "string"));
    } catch (storageError) {
      console.error("Could not load local demo orders.", storageError);
      setError("Demo order history couldn't be read from this browser.");
    }
  }, [user]);

  return (
    <PageShell eyebrow="LOCAL CHECKOUT PREVIEW" title="Your demo history" description="Saved on this device for your signed-in account; never submitted to a restaurant.">
      {!user ? <div className="empty-state"><span className="empty-icon"><UserRound size={29} /></span><h2>Sign in to try checkout</h2><p>Demo order history stays in this browser.</p><Link className="button button-primary" to="/account?next=orders">Sign in <ArrowRight size={17} /></Link></div>
        : error ? <div className="empty-state" role="alert"><CircleAlert size={26} /><h2>Demo history unavailable</h2><p>{error}</p></div>
          : orders.length === 0 ? <div className="empty-state"><span className="empty-icon"><Truck size={29} /></span><h2>No demo orders yet</h2><p>Your next great meal is a preview away.</p><Link className="button button-primary" to="/">Explore the menu <ArrowRight size={17} /></Link></div>
            : <div className="orders-list">{orders.map((order) => <article className="order-card" key={order.id}><div className="order-card-top"><div><span className="eyebrow">DEMO {order.id}</span><h2>{order.status}</h2></div><span className="order-status"><Check size={15} /> Demo only</span></div><p className="order-date">{new Date(order.placedAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</p><div className="order-items">{order.items.map((item) => <span key={item.id}>{item.quantity} × {item.name}</span>)}</div><div className="order-card-bottom"><span>{order.address}, {order.area} · {order.postalCode}</span><strong>₹{order.total}</strong></div></article>)}</div>}
    </PageShell>
  );
}

function AccountPage({ setNotice, refreshAccount }) {
  const { user, profile, isAdmin, loading, error: accountError, updateAccountProfile } = useAuth();
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [sendingVerification, setSendingVerification] = useState(false);

  async function saveProfile(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setError("");
    setSaving(true);
    try {
      await updateAccountProfile({
        displayName: String(data.get("displayName")),
        phone: String(data.get("phone")),
        defaultAddress: String(data.get("defaultAddress")),
      });
      setNotice("Your account details are saved.");
    } catch (saveError) {
      console.error("Could not save the customer profile.", saveError);
      setError(saveError.message || "We couldn't save your details. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function sendVerification() {
    setSendingVerification(true);
    setError("");
    try {
      await resendVerificationEmail(user);
      setNotice("Verification email sent. Check your inbox and spam folder.");
    } catch (verificationError) {
      console.error("Could not send the email verification link.", verificationError);
      setError(verificationError.message || "We couldn't send the verification email.");
    } finally {
      setSendingVerification(false);
    }
  }

  if (loading) return <PageShell eyebrow="YOUR yumLICIOUS ACCOUNT" title="One moment…" description="Loading your account details."><div className="empty-state"><LoaderCircle className="spin" size={27} /></div></PageShell>;
  if (!user) return <AuthPanel setNotice={setNotice} />;

  return (
    <PageShell eyebrow="YOUR yumLICIOUS ACCOUNT" title={<>Good to see you, <span className="title-accent">{profile?.displayName?.split(" ")[0] || "friend"}.</span></>} description="Keep your details handy and your favourites close.">
      <div className="account-layout">
        <div className="account-main">
          <section className="account-panel card-surface">
            <div className="account-panel-heading"><span className="account-icon"><UserRound size={20} /></span><div><h2>Your details</h2><p>Used to make checkout quicker next time.</p></div></div>
            <form className="account-form" onSubmit={saveProfile}>
              <label>Full name<input name="displayName" defaultValue={profile?.displayName ?? user.displayName ?? ""} autoComplete="name" minLength="2" maxLength="100" required /></label>
              <label>Email address<input value={user.email ?? ""} type="email" disabled /></label>
              <label>Phone number<input name="phone" defaultValue={profile?.phone ?? ""} autoComplete="tel" type="tel" pattern="\+?[0-9\s]{10,16}" /></label>
              <label>Default delivery address<textarea name="defaultAddress" defaultValue={profile?.defaultAddress ?? ""} autoComplete="street-address" rows="3" maxLength="500" /></label>
              {(error || accountError) && <p className="form-error" role="alert">{error || accountError}</p>}
              <button className="button button-primary" type="submit" disabled={saving}>{saving ? <><LoaderCircle className="spin" size={17} /> Saving…</> : <>Save my details <Check size={17} /></>}</button>
            </form>
          </section>
          {!user.emailVerified && <section className="verification-panel" role="status"><span><Mail size={20} /></span><div><strong>Verify your email</strong><p>We sent a verification link to {user.email}. Please check your inbox.</p><button className="button button-outline" type="button" disabled={sendingVerification} onClick={sendVerification}>{sendingVerification ? "Sending…" : "Resend verification email"}</button><button className="text-button" type="button" onClick={async () => { try { await refreshAccount(); setNotice("Account verification status refreshed."); } catch (refreshError) { console.error("Could not refresh account verification.", refreshError); setError("We couldn't refresh your verification status."); } }}>I verified — refresh status</button></div></section>}
        </div>
        <aside className="account-shortcuts"><h2>Your yumLicious</h2><Link to="/orders"><ClipboardList size={18} /><span><strong>Demo history</strong><small>Saved only in this browser</small></span><ArrowRight size={16} /></Link><Link to="/favorites"><Heart size={18} /><span><strong>Saved favourites</strong><small>Your go-to dishes, all together</small></span><ArrowRight size={16} /></Link>{isAdmin && <Link to="/admin"><Settings2 size={18} /><span><strong>Kitchen dashboard</strong><small>Manage your menu and delivery preview</small></span><ArrowRight size={16} /></Link>}<button type="button" className="button button-outline account-signout" onClick={async () => { try { await signOutAccount(); setNotice("You are signed out."); } catch (signOutError) { console.error("Could not sign out.", signOutError); setError("We couldn't sign you out. Please try again."); } }}><LogOut size={17} /> Sign out</button></aside>
      </div>
    </PageShell>
  );
}

function AuthPanel({ setNotice }) {
  const { refreshAccount } = useAuth();
  const [mode, setMode] = useState("signin");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState("");
  const location = useLocation();
  const navigate = useNavigate();
  const requestedNext = new URLSearchParams(location.search).get("next");
  const destination = requestedNext === "checkout" ? "/checkout" : requestedNext === "orders" ? "/orders" : "/";

  async function handleSubmit(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const submittedEmail = String(data.get("email")).trim();
    setEmail(submittedEmail);
    setBusy(true);
    setError("");
    try {
      if (mode === "reset") {
        await sendPasswordReset(submittedEmail);
        setNotice("If an account exists for that email, a password reset link is on its way.");
        setMode("signin");
        return;
      }
      if (mode === "signup") {
        const displayName = String(data.get("displayName")).trim();
        await createAccount(submittedEmail, String(data.get("password")), displayName);
        setNotice("Account created. Check your email to verify your address before ordering.");
      } else {
        await signIn(submittedEmail, String(data.get("password")));
        setNotice("Welcome back!");
      }
      navigate(destination);
    } catch (authError) {
      console.error("Could not authenticate the customer.", authError);
      const messages = {
        "auth/email-already-in-use": "There is already an account with this email. Try signing in.",
        "auth/invalid-credential": "That email and password combination doesn't match.",
        "auth/invalid-email": "Enter a valid email address.",
        "auth/weak-password": "Choose a password with at least 8 characters.",
        "auth/too-many-requests": "Too many attempts. Please wait a little and try again.",
      };
      setError(messages[authError.code] ?? authError.message ?? "We couldn't complete that request. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handleGoogleSignIn() {
    setBusy(true);
    setError("");
    try {
      await signInWithGoogle();
      await refreshAccount();
      setNotice("Signed in with Google.");
      navigate(destination);
    } catch (authError) {
      console.error("Could not sign in with Google.", authError);
      const messages = {
        "auth/popup-closed-by-user": "The Google sign-in window was closed before finishing.",
        "auth/popup-blocked": "Your browser blocked the Google sign-in window. Allow pop-ups and try again.",
        "auth/unauthorized-domain": "Add this website's domain to Firebase Authentication's authorized domains.",
        "auth/account-exists-with-different-credential": "An account already uses this email with another sign-in method.",
      };
      setError(messages[authError.code] ?? authError.message ?? "Google sign-in failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <PageShell eyebrow="YOUR yumLICIOUS ACCOUNT" title={mode === "signup" ? "Let's get you set up." : mode === "reset" ? "A fresh start." : "Good food starts here."} description={mode === "signup" ? "Create an account to save favourites and follow your orders." : mode === "reset" ? "We'll email you a link to reset your password." : "Sign in to see your orders, save favourites and check out."}>
      {!firebaseConfigured && <div className="catalog-notice catalog-notice-demo">Accounts are not enabled yet. Configure Firebase to sign in.</div>}
      <form className="auth-card card-surface" onSubmit={handleSubmit}>
        {mode === "signup" && <label>Your name<input name="displayName" autoComplete="name" minLength="2" maxLength="100" placeholder="How should we greet you?" required /></label>}
        <label>Email address<input name="email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" required /></label>
        {mode !== "reset" && <label>Password<input name="password" type="password" autoComplete={mode === "signup" ? "new-password" : "current-password"} minLength="8" required /></label>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="button button-primary auth-submit" type="submit" disabled={busy || !firebaseConfigured}>{busy ? <><LoaderCircle className="spin" size={17} /> Please wait…</> : mode === "signup" ? "Create my account" : mode === "reset" ? "Send reset link" : "Sign in"} <ArrowRight size={17} /></button>
        {mode !== "reset" && <><div className="auth-divider"><span>or</span></div><button className="button button-outline google-signin" type="button" disabled={busy || !firebaseConfigured} onClick={handleGoogleSignIn}>{busy ? <LoaderCircle className="spin" size={17} /> : <LogIn size={17} />} Continue with Google</button></>}
        {mode === "signin" && <button className="text-button auth-switch" type="button" onClick={() => { setError(""); setMode("reset"); }}>Forgot your password?</button>}
        <div className="auth-switches">
          {mode !== "signin" && <button className="text-button" type="button" onClick={() => { setError(""); setMode("signin"); }}>Back to sign in</button>}
          {mode !== "signup" && <button className="text-button" type="button" onClick={() => { setError(""); setMode("signup"); }}>New here? Create an account</button>}
          {mode === "signup" && <button className="text-button" type="button" onClick={() => { setError(""); setMode("signin"); }}>Already have an account? Sign in</button>}
        </div>
        <p className="demo-note">Email/password and Google sign-in. Checkout is a local-only demo preview.</p>
      </form>
    </PageShell>
  );
}

function FavoritesPage({ menuItems, setNotice }) {
  const { user, loading } = useAuth();
  const { favoriteIds, toggleDishFavorite } = useFavorites(user, setNotice);
  const favorites = resolveFavoriteItems(menuItems, favoriteIds, sampleDishes);

  return <PageShell eyebrow="YOUR PERSONAL SHORTLIST" title={<>The ones you <span className="title-accent">love.</span></>} description="Your saved dishes, ready whenever the craving hits.">
    {loading ? <div className="empty-state"><LoaderCircle className="spin" size={26} /><p>Loading your account…</p></div>
      : !user ? <div className="empty-state"><span className="empty-icon"><Heart size={29} /></span><h2>Save your favourites</h2><p>Sign in to keep the dishes you love close at hand.</p><Link className="button button-primary" to="/account">Sign in <ArrowRight size={17} /></Link></div>
        : favorites.length ? <div className="dish-grid">{favorites.map((dish) => <DishCard key={dish.id} dish={dish} setNotice={setNotice} isFavorite onFavorite={() => toggleDishFavorite(dish)} />)}</div>
          : <div className="empty-state"><span className="empty-icon"><Heart size={29} /></span><h2>Nothing saved just yet</h2><p>Tap the heart on a menu item to keep it here for next time.</p><Link className="button button-primary" to="/">Explore the menu <ArrowRight size={17} /></Link></div>}
  </PageShell>;
}

function ReviewPanel({ dish }) {
  const [reviews, setReviews] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => subscribeToReviews(
    dish.id,
    setReviews,
    (reviewError) => {
      console.error(`Could not load reviews for ${dish.id}.`, reviewError);
      setError("Reviews couldn't be loaded right now.");
    },
  ), [dish.id]);

  return <div className="review-panel">
    <div className="catalog-notice catalog-notice-demo">Review submission is paused in the Spark preview. Enable Cloud Functions later for verified reviews and trustworthy rating totals.</div>
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="review-list">
      {reviews.length ? reviews.map((review) => <article className="review-item" key={review.id}><div><strong>{review.displayName || "yumLicious customer"}</strong><span className="review-stars" aria-label={`${review.rating} out of 5 stars`}>{"★".repeat(review.rating)}{"☆".repeat(5 - review.rating)}</span></div><p>{review.comment}</p></article>) : <p className="review-empty">No customer reviews yet. Be the first to share what you think.</p>}
    </div>
  </div>;
}

function AdminPage({ deliverySettings, setNotice, refreshAccount }) {
  const { user, isAdmin, loading } = useAuth();
  const [refreshError, setRefreshError] = useState("");

  if (loading) return <PageShell eyebrow="KITCHEN DASHBOARD" title="Checking access…" description="Loading your account role."><div className="empty-state"><LoaderCircle className="spin" size={26} /></div></PageShell>;
  if (!firebaseConfigured) return <PageShell eyebrow="KITCHEN DASHBOARD" title="Connect Firebase first." description="The admin dashboard needs Firebase Authentication and Firestore."><div className="catalog-notice catalog-notice-demo">Configure Firebase Auth and Firestore before managing the live menu.</div></PageShell>;
  if (!user) return <PageShell eyebrow="KITCHEN DASHBOARD" title="Team sign-in." description="Sign in with your administrator account to continue."><Link className="button button-primary" to="/account">Sign in <ArrowRight size={17} /></Link></PageShell>;
  if (!isAdmin) return <PageShell eyebrow="KITCHEN DASHBOARD" title="Set up admin access." description="For this no-cost preview, add your own admin role from the Firebase Console."><div className="admin-bootstrap card-surface"><p>In Firestore, create <code>admins/{user.uid}</code> with the field <code>role: "admin"</code>. Keep this document private and only grant it to accounts you control.</p><p>Your signed-in account: <strong>{user.email}</strong></p><p className="admin-uid">{user.uid}</p>{refreshError && <p className="form-error" role="alert">{refreshError}</p>}<button className="button button-primary" type="button" onClick={async () => { try { await refreshAccount(); setRefreshError(""); setNotice("Admin access refreshed."); } catch (error) { console.error("Could not refresh admin access.", error); setRefreshError("We couldn't refresh your role. Check the Firestore admin document and try again."); } }}>I added the admin document — refresh</button></div></PageShell>;
  return <AdminDashboard deliverySettings={deliverySettings} setNotice={setNotice} />;
}

function AdminDashboard({ deliverySettings, setNotice }) {
  const [activeTab, setActiveTab] = useState("menu");
  const [menuItems, setMenuItems] = useState([]);
  const [restaurants, setRestaurants] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    const handleError = (subscriptionError) => {
      console.error("Could not load administrator data.", subscriptionError);
      setError("Some dashboard data couldn't be loaded. Check your Firebase rules and refresh.");
    };
    const stopMenu = subscribeToAdminMenu(setMenuItems, handleError);
    const stopRestaurants = subscribeToAdminRestaurants(setRestaurants, handleError);
    return () => {
      stopMenu();
      stopRestaurants();
    };
  }, []);

  return <PageShell eyebrow="KITCHEN DASHBOARD" title={<>The kitchen, <span className="title-accent">your way.</span></>} description="Manage your live menu, restaurants and delivery preview settings.">
    <div className="admin-dashboard">
      <div className="catalog-notice catalog-notice-demo">Spark preview: menu and delivery settings sync through Firestore. Orders and review submissions are demo-only until Cloud Functions are deployed.</div>
      <div className="admin-tabs" role="tablist" aria-label="Admin sections">{[["menu", "Menu"], ["restaurants", "Restaurants"], ["delivery", "Delivery"], ["orders", "Orders (later)"]].map(([tab, label]) => <button key={tab} type="button" role="tab" aria-selected={activeTab === tab} className={activeTab === tab ? "active" : ""} onClick={() => { setActiveTab(tab); setError(""); }}>{label}</button>)}</div>
      {error && <p className="form-error" role="alert">{error}</p>}
      {activeTab === "menu" && <AdminMenuManager items={menuItems} restaurants={restaurants} setNotice={setNotice} />}
      {activeTab === "restaurants" && <AdminRestaurantManager restaurants={restaurants} setNotice={setNotice} />}
      {activeTab === "delivery" && <AdminDeliveryManager key={JSON.stringify(deliverySettings ?? {})} settings={deliverySettings} setNotice={setNotice} />}
      {activeTab === "orders" && <AdminOrderManager />}
    </div>
  </PageShell>;
}

function AdminMenuManager({ items, restaurants, setNotice }) {
  const [editing, setEditing] = useState(null);
  const [formRevision, setFormRevision] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function saveDish(event) {
    event.preventDefault();
    if (!restaurants.length) {
      setError("Add an available restaurant before publishing a menu item.");
      return;
    }
    const data = new FormData(event.currentTarget);
    const name = String(data.get("name")).trim();
    const restaurantId = String(data.get("restaurantId"));
    const itemId = editing?.id ?? `${slugify(`${restaurantId}-${name}`)}-${globalThis.crypto.randomUUID().slice(0, 8)}`;
    const imageUrl = String(data.get("imageUrl")).trim();
    setBusy(true);
    setError("");
    try {
      let isSecureImage = false;
      try {
        isSecureImage = new URL(imageUrl).protocol === "https:";
      } catch (imageError) {
        if (!(imageError instanceof TypeError)) throw imageError;
      }
      if (!isSecureImage) throw new Error("Choose a valid HTTPS food image before publishing this dish.");
      const existing = editing ?? {};
      await saveMenuItem(itemId, {
        name,
        description: String(data.get("description")).trim(),
        category: String(data.get("category")).trim(),
        price: Number(data.get("price")),
        deliveryTime: `${Number(data.get("time"))} min`,
        tag: String(data.get("tag")).trim(),
        restaurantId,
        imageUrl,
        rating: existing.rating ?? 0,
        reviewCount: existing.reviewCount ?? 0,
        ratingSum: existing.ratingSum ?? 0,
        isPopular: existing.isPopular ?? false,
        searchTerms: existing.searchTerms ?? [],
        available: data.get("available") === "on",
        createdAt: existing.createdAt,
      });
      setEditing(null);
      setFormRevision((revision) => revision + 1);
      setNotice(editing ? "Menu item updated." : "Menu item published.");
    } catch (saveError) {
      console.error("Could not save the menu item.", saveError);
      setError(saveError.message || "We couldn't save this dish. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function setAvailability(item, available) {
    let isSecureImage = false;
    try {
      isSecureImage = new URL(item.imageUrl).protocol === "https:";
    } catch (imageError) {
      if (!(imageError instanceof TypeError)) throw imageError;
    }
    if (available && (!item.name || !item.category || !isSecureImage || !item.restaurantId || !Number.isFinite(item.price))) {
      setError("Complete this dish's name, category, image, price and restaurant before publishing it.");
      return;
    }
    try {
      const { id, image, time, ...menuItem } = item;
      await saveMenuItem(id, { ...menuItem, imageUrl: item.imageUrl, deliveryTime: time, available });
      setNotice(`${item.name} ${available ? "published" : "hidden"} from the live menu.`);
    } catch (availabilityError) {
      console.error(`Could not update availability for ${item.id}.`, availabilityError);
      setError("We couldn't update that item's availability.");
    }
  }

  return <div className="admin-content-grid">
    <section className="admin-form-panel card-surface"><div className="admin-panel-heading"><div><span className="eyebrow">{editing ? "EDIT MENU ITEM" : "ADD A DISH"}</span><h2>{editing ? editing.name : "Publish a new favourite"}</h2></div>{editing && <button type="button" className="text-button" onClick={() => setEditing(null)}>Cancel edit</button>}</div>
      <form key={`${editing?.id ?? "new"}-${formRevision}`} className="admin-form" onSubmit={saveDish}>
        <label>Dish name<input name="name" defaultValue={editing?.name ?? ""} maxLength="100" required /></label>
        <label>Description<textarea name="description" defaultValue={editing?.description ?? ""} rows="3" maxLength="500" required /></label>
        <div className="address-grid"><label>Category<input name="category" defaultValue={editing?.category ?? ""} maxLength="50" placeholder="Mains, Dessert…" required /></label><label>Price (₹)<input name="price" type="number" min="1" max="100000" step="1" defaultValue={editing?.price ?? ""} required /></label></div>
        <div className="address-grid"><label>Prep time (minutes)<input name="time" type="number" min="1" max="240" defaultValue={Number.parseInt(editing?.time, 10) || 25} required /></label><label>Short label<input name="tag" defaultValue={editing?.tag ?? "Kitchen favourite"} maxLength="30" /></label></div>
        <label>Restaurant<select name="restaurantId" required defaultValue={editing?.restaurantId ?? ""}><option value="" disabled>Choose a restaurant</option>{restaurants.filter((restaurant) => restaurant.available).map((restaurant) => <option key={restaurant.id} value={restaurant.id}>{restaurant.name}</option>)}</select></label>
        <label>Food image URL<input name="imageUrl" type="url" inputMode="url" defaultValue={editing?.imageUrl ?? ""} placeholder="https://images.example.com/dish.jpg" maxLength="2048" required /><small>Use an HTTPS image URL. Firebase Storage uploads aren’t enabled in this Spark preview.</small></label>
        <label className="checkbox-option"><input name="available" type="checkbox" defaultChecked={editing ? editing.available : true} /> Publish this item in the live menu</label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="button button-primary" type="submit" disabled={busy || !restaurants.some((restaurant) => restaurant.available)}>{busy ? <><LoaderCircle className="spin" size={17} /> Saving…</> : <>{editing ? "Save changes" : "Publish dish"} <ArrowRight size={17} /></>}</button>
      </form>
    </section>
    <section className="admin-list-panel"><div className="admin-panel-heading"><div><span className="eyebrow">YOUR CATALOGUE</span><h2>{items.length} menu {items.length === 1 ? "item" : "items"}</h2></div></div>
      {items.length ? <div className="admin-item-list">{items.map((item) => <article className="admin-item-row" key={item.id}><img src={item.image} alt="" /><div className="admin-item-copy"><strong>{item.name}</strong><small>{item.category} · ₹{item.price}</small><span className={`admin-availability${item.available ? " is-live" : ""}`}>{item.available ? "Live" : "Hidden"}</span></div><button className="icon-button" type="button" aria-label={`Edit ${item.name}`} onClick={() => { setEditing(item); setError(""); }}><Pencil size={17} /></button><button className="icon-button" type="button" aria-label={`${item.available ? "Hide" : "Publish"} ${item.name}`} onClick={() => setAvailability(item, !item.available)}>{item.available ? <X size={17} /> : <Check size={17} />}</button></article>)}</div> : <div className="admin-empty"><ImagePlus size={25} /><p>Your menu is empty. Add a dish to publish it.</p></div>}
    </section>
  </div>;
}

function AdminRestaurantManager({ restaurants, setNotice }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function addRestaurant(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(event.currentTarget);
    const name = String(data.get("name")).trim();
    const id = `${slugify(name)}-${globalThis.crypto.randomUUID().slice(0, 8)}`;
    setBusy(true);
    setError("");
    try {
      await saveRestaurant(id, {
        name,
        cuisine: String(data.get("cuisine")).trim(),
        description: String(data.get("description")).trim(),
        deliveryTime: `${Number(data.get("deliveryTime"))} min`,
        areas: String(data.get("areas")).split(",").map((area) => area.trim()).filter(Boolean),
        available: data.get("available") === "on",
      });
      form.reset();
      setNotice("Restaurant added.");
    } catch (saveError) {
      console.error("Could not save the restaurant.", saveError);
      setError(saveError.message || "We couldn't save this restaurant.");
    } finally {
      setBusy(false);
    }
  }

  async function toggleRestaurant(restaurant) {
    try {
      await saveRestaurant(restaurant.id, {
        name: restaurant.name,
        cuisine: restaurant.cuisine,
        description: restaurant.description,
        deliveryTime: restaurant.deliveryTime,
        areas: restaurant.areas ?? [],
        available: !restaurant.available,
        createdAt: restaurant.createdAt,
      });
      setNotice(`${restaurant.name} ${restaurant.available ? "paused" : "published"}.`);
    } catch (updateError) {
      console.error(`Could not update restaurant ${restaurant.id}.`, updateError);
      setError("We couldn't update that restaurant.");
    }
  }

  return <div className="admin-content-grid">
    <section className="admin-form-panel card-surface"><div className="admin-panel-heading"><div><span className="eyebrow">ADD A KITCHEN</span><h2>Welcome a restaurant</h2></div></div><form className="admin-form" onSubmit={addRestaurant}><label>Restaurant name<input name="name" maxLength="100" required /></label><label>Cuisine<input name="cuisine" maxLength="100" placeholder="North Indian, bakery…" required /></label><label>About this kitchen<textarea name="description" rows="3" maxLength="500" /></label><div className="address-grid"><label>Delivery time (minutes)<input name="deliveryTime" type="number" min="1" max="240" defaultValue="30" required /></label><label>Areas (comma separated)<input name="areas" maxLength="500" placeholder="Andheri, Bandra" /></label></div><label className="checkbox-option"><input name="available" type="checkbox" defaultChecked /> Publish restaurant</label>{error && <p className="form-error" role="alert">{error}</p>}<button className="button button-primary" type="submit" disabled={busy}>{busy ? "Saving…" : <>Add restaurant <ArrowRight size={17} /></>}</button></form></section>
    <section className="admin-list-panel"><div className="admin-panel-heading"><div><span className="eyebrow">YOUR RESTAURANTS</span><h2>{restaurants.length} {restaurants.length === 1 ? "kitchen" : "kitchens"}</h2></div></div>{restaurants.length ? <div className="admin-item-list">{restaurants.map((restaurant) => <article className="admin-item-row restaurant-admin-row" key={restaurant.id}><span className="restaurant-mark"><Store size={20} /></span><div className="admin-item-copy"><strong>{restaurant.name}</strong><small>{restaurant.cuisine || "Kitchen favourites"}</small><span className={`admin-availability${restaurant.available ? " is-live" : ""}`}>{restaurant.available ? "Live" : "Paused"}</span></div><button className="button button-outline" type="button" onClick={() => toggleRestaurant(restaurant)}>{restaurant.available ? "Pause" : "Publish"}</button></article>)}</div> : <div className="admin-empty"><Store size={25} /><p>Add your first restaurant to start building the menu.</p></div>}</section>
  </div>;
}

function AdminDeliveryManager({ settings, setNotice }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function updateDelivery(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const areas = String(data.get("deliveryAreas")).split(",").map((area) => area.trim()).filter(Boolean);
    setBusy(true);
    setError("");
    try {
      await saveDeliverySettings({
        enabled: data.get("enabled") === "on",
        deliveryAreas: [...new Set(areas)],
        deliveryFee: Number(data.get("deliveryFee")),
        freeDeliveryAbove: Number(data.get("freeDeliveryAbove")) || null,
        minimumOrder: Number(data.get("minimumOrder")),
        currency: "INR",
      });
      setNotice("Delivery settings updated.");
    } catch (saveError) {
      console.error("Could not save delivery settings.", saveError);
      setError(saveError.message || "We couldn't save delivery settings.");
    } finally {
      setBusy(false);
    }
  }

  return <section className="admin-form-panel card-surface delivery-admin-panel"><div className="admin-panel-heading"><div><span className="eyebrow">PREVIEW SETTINGS</span><h2>Set sample delivery details</h2></div></div><form className="admin-form" onSubmit={updateDelivery}><label className="checkbox-option"><input name="enabled" type="checkbox" defaultChecked={settings?.enabled === true} /> Show these areas and fees in the local preview</label><label>Preview areas (comma separated)<textarea name="deliveryAreas" defaultValue={settings?.deliveryAreas?.join(", ") ?? ""} rows="3" placeholder="Bandra, Andheri, Powai" required /></label><div className="address-grid"><label>Sample delivery fee (₹)<input name="deliveryFee" type="number" min="0" max="10000" step="1" defaultValue={settings?.deliveryFee ?? 0} required /></label><label>Free delivery above (₹)<input name="freeDeliveryAbove" type="number" min="0" max="100000" step="1" defaultValue={settings?.freeDeliveryAbove ?? ""} placeholder="Leave 0 for no threshold" /></label><label>Sample minimum order (₹)<input name="minimumOrder" type="number" min="0" max="100000" step="1" defaultValue={settings?.minimumOrder ?? 0} required /></label></div>{error && <p className="form-error" role="alert">{error}</p>}<button className="button button-primary" type="submit" disabled={busy}>{busy ? "Saving…" : <>Save preview settings <Check size={17} /></>}</button><p className="demo-note">These settings do not activate real delivery or checkout.</p></form></section>;
}

function AdminOrderManager() {
  return <section className="admin-form-panel card-surface"><div className="admin-panel-heading"><div><span className="eyebrow">NOT CONNECTED IN SPARK PREVIEW</span><h2>Real order management comes later</h2></div></div><p className="admin-preview-copy">Customer checkout currently saves demo orders only in each customer’s browser. Nothing is sent to this dashboard. Cloud Functions are needed to verify current menu prices and safely create real orders.</p><Link className="button button-outline" to="/checkout">Try the local checkout preview <ArrowRight size={17} /></Link></section>;
}

function slugify(value) {
  const slug = value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);
  return slug || "menu-item";
}

function AboutPage() {
  return <PageShell eyebrow="A GOOD MEAL CAN CHANGE YOUR DAY" title={<>A little more <span className="title-accent">joy in every bite.</span></>} description="We bring your neighbourhood's best kitchens a little closer to home.">
    <section className="story-panel"><div><span className="eyebrow">WHY WE'RE HERE</span><h2>Good food should feel easy.</h2><p>yumLicious started with a simple idea: finding a great meal shouldn't be the hard part of your day. So we bring local kitchens, fresh ingredients and a little extra care straight to your doorstep.</p><p>From a quick weekday lunch to a much-deserved Friday treat, every order is made fresh and delivered with love.</p><Link className="button button-primary" to="/">Find your next favourite <ArrowRight size={17} /></Link></div><div className="story-image"><img src={paneerImage} alt="Fresh, colourful meal made with care" /><span><Heart size={17} fill="currentColor" /> A little love, in every order</span></div></section>
    <div className="value-grid"><article><span><Leaf size={21} /></span><h3>Fresh is our thing</h3><p>We champion meals prepared fresh, with ingredients worth feeling good about.</p></article><article><span><MapPin size={21} /></span><h3>Local tastes, closer</h3><p>Every order supports the neighbourhood kitchens bringing your favourites to life.</p></article><article><span><Clock3 size={21} /></span><h3>Good food, no fuss</h3><p>Thoughtful service, simple ordering and meals that arrive right on time.</p></article></div>
  </PageShell>;
}

function ContactPage({ setNotice }) {
  function sendMessage(event) {
    event.preventDefault();
    const form = event.currentTarget;
    form.reset();
    setNotice("Thanks for reaching out — we'll be in touch soon.");
  }

  return <PageShell eyebrow="WE'RE ALL EARS" title="Let's talk food." description="Questions, kind words, favourite dish recommendations? We're listening.">
    <div className="contact-layout"><div className="contact-card"><span className="contact-icon"><MapPin size={20} /></span><h2>Come say hello</h2><p>Mumbai, India<br />Here for you, Monday to Saturday.</p><a href="mailto:support@yumlicious.com">support@yumlicious.com</a><span className="contact-hours"><Clock3 size={16} /> 9:00 am – 8:00 pm</span></div><form className="contact-form card-surface" onSubmit={sendMessage}><label>Your name<input name="name" autoComplete="name" placeholder="What's your name?" required /></label><label>Email address<input name="email" type="email" autoComplete="email" placeholder="you@example.com" required /></label><label>What can we help with?<textarea name="message" rows="5" placeholder="Tell us a little more..." required /></label><button className="button button-primary" type="submit">Send us a note <ArrowRight size={17} /></button><p className="demo-note">Contact form is a frontend demo; messages are not sent to a server yet.</p></form></div>
  </PageShell>;
}

function PageShell({ eyebrow, title, description, children }) {
  return <section className="page-shell"><div className="page-heading"><span className="eyebrow">{eyebrow}</span><h1>{title}</h1><p>{description}</p></div>{children}</section>;
}

function NotFoundPage() {
  return <PageShell eyebrow="WELL, THIS IS AWKWARD" title="That page wandered off." description="Let's get you back to something delicious."><Link className="button button-primary" to="/">Back to yumLicious <ArrowRight size={17} /></Link></PageShell>;
}

function SiteFooter() {
  return <footer className="site-footer"><Link className="brand footer-brand" to="/"><span className="brand-mark">y<span>.</span></span><span>yum<span className="brand-accent">Licious</span></span></Link><p>Good food, good mood. Delivered with love.</p><div className="footer-links"><Link to="/about">Our story</Link><Link to="/contact">Contact</Link><Link to="/orders">Your orders</Link></div><small>© {new Date().getFullYear()} yumLicious. Made with <Heart size={13} fill="currentColor" /> in Mumbai.</small></footer>;
}
