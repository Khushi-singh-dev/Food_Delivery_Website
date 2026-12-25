import { createContext, useContext, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  Clock3,
  Heart,
  Leaf,
  MapPin,
  Menu,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
  Star,
  Trash2,
  Truck,
  X,
} from "lucide-react";
import { Link, NavLink, Route, Routes, useNavigate } from "react-router-dom";
import { filterMenuItems } from "./catalog.js";
import { firebaseConfigured } from "./firebase-config.js";
import { paneerImage, pizzaImage, sampleDishes } from "./menu-data.js";

const CartContext = createContext(null);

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

function App() {
  const [cart, setCart] = useState(readSavedCart);
  const [notice, setNotice] = useState("");
  const [menuItems, setMenuItems] = useState(firebaseConfigured ? [] : sampleDishes);
  const [catalogStatus, setCatalogStatus] = useState(firebaseConfigured ? "loading" : "demo");
  const [catalogMessage, setCatalogMessage] = useState("");

  useEffect(() => {
    if (!firebaseConfigured) return undefined;

    let disposed = false;
    let unsubscribe;
    setCatalogStatus("loading");

    import("./firebase.js")
      .then(({ subscribeToMenu }) => {
        if (disposed) return;
        unsubscribe = subscribeToMenu(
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
            setCatalogMessage("The live menu could not be loaded. Showing the sample menu instead.");
          },
        );
      })
      .catch((error) => {
        console.error("Could not initialize the Firebase menu.", error);
        if (disposed) return;
        setMenuItems(sampleDishes);
        setCatalogStatus("error");
        setCatalogMessage("The live menu could not be initialized. Showing the sample menu instead.");
      });

    return () => {
      disposed = true;
      unsubscribe?.();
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
      <SiteLayout notice={notice}>
        <Routes>
          <Route path="/" element={<HomePage menuItems={menuItems} catalogStatus={catalogStatus} catalogMessage={catalogMessage} setNotice={setNotice} />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/checkout" element={<CheckoutPage setNotice={setNotice} />} />
          <Route path="/orders" element={<OrdersPage />} />
          <Route path="/contact" element={<ContactPage setNotice={setNotice} />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </SiteLayout>
    </CartContext.Provider>
  );
}

function SiteLayout({ children, notice }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const { cartCount } = useContext(CartContext);
  const navItems = [
    { to: "/", label: "Home", end: true },
    { to: "/about", label: "Our story" },
    { to: "/orders", label: "Orders" },
    { to: "/contact", label: "Contact" },
  ];

  function closeMenu() {
    setMenuOpen(false);
  }

  return (
    <>
      <div className="topline">
        <span><Sparkles size={14} /> Good food, good mood. Delivered with love.</span>
        <span className="topline-location"><MapPin size={14} /> Delivering across Mumbai <ChevronDown size={14} /></span>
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
        </nav>
      </header>
      <main>{children}</main>
      <SiteFooter />
      {notice && <div className="toast" role="status"><Check size={18} />{notice}</div>}
    </>
  );
}

function HomePage({ menuItems, catalogStatus, catalogMessage, setNotice }) {
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const categoryOptions = useMemo(
    () => [
      "All",
      ...(menuItems.some((dish) => dish.isPopular) ? ["Popular"] : []),
      ...new Set(menuItems.map((dish) => dish.category).filter(
        (category) => category && category.toLowerCase() !== "popular",
      )),
    ],
    [menuItems],
  );
  const filteredDishes = useMemo(
    () => filterMenuItems(menuItems, query, activeCategory),
    [menuItems, query, activeCategory],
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
            <span><Truck size={17} /> Free delivery over ₹399</span>
            <span><Star size={17} fill="currentColor" /> 4.9 customer rating</span>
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
        {catalogStatus === "empty" && <div className="catalog-notice catalog-notice-empty" role="status">The live menu is empty right now. Check back soon.</div>}
        {catalogStatus === "loading" ? (
          <div className="empty-state menu-empty"><Sparkles size={28} /><h3>Finding the freshest bites</h3><p>Loading the live menu and today’s availability.</p></div>
        ) : filteredDishes.length ? (
          <div className="dish-grid">
            {filteredDishes.map((dish) => <DishCard key={dish.id} dish={dish} setNotice={setNotice} />)}
          </div>
        ) : (
          <div className="empty-state menu-empty"><Search size={28} /><h3>{catalogStatus === "empty" ? "The kitchen is quiet for now" : "No bites found just yet"}</h3><p>{catalogStatus === "empty" ? "There are no published menu items at the moment." : "Try another search or choose a different category."}</p><button className="button button-outline" type="button" onClick={() => { setQuery(""); setActiveCategory("All"); }}>Show everything</button></div>
        )}
      </section>

      <section className="delivery-callout">
        <div><span className="eyebrow">YOUR TABLE IS WAITING</span><h2>Good things are<br /><span>just a few taps away.</span></h2><p>Pick a favourite, settle in, and let us take care of the rest.</p><Link className="button button-light" to="/cart">Go to my basket <ArrowRight size={17} /></Link></div>
        <div className="callout-sticker"><Truck size={38} /><span>Fresh to<br />your door</span></div>
      </section>
    </>
  );
}

function DishCard({ dish, setNotice }) {
  const { changeQuantity } = useContext(CartContext);
  const [isSaved, setIsSaved] = useState(false);
  function addDish() {
    changeQuantity(dish.id, 1, dish);
    setNotice(`${dish.name} added to your basket`);
  }
  function toggleFavorite() {
    const nextSaved = !isSaved;
    setIsSaved(nextSaved);
    setNotice(nextSaved ? "Added to your favourites" : "Removed from your favourites");
  }

  return (
    <article className="dish-card">
      <div className="dish-photo"><img src={dish.image} alt={dish.name} loading="lazy" /><span className="dish-tag">{dish.tag}</span><button className={`favorite-button${isSaved ? " is-saved" : ""}`} type="button" aria-label={`${isSaved ? "Remove" : "Save"} ${dish.name} ${isSaved ? "from" : "to"} favourites`} aria-pressed={isSaved} onClick={toggleFavorite}><Heart size={17} /></button></div>
      <div className="dish-content"><div className="dish-title-row"><h3>{dish.name}</h3><span className="dish-rating"><Star size={14} fill="currentColor" /> {dish.rating}</span></div><p>{dish.description}</p><div className="dish-meta"><span><Clock3 size={14} /> {dish.time}</span><span>{dish.category}</span></div><div className="dish-bottom"><strong>₹{dish.price}</strong><button className="add-button" type="button" onClick={addDish}><Plus size={17} /> Add</button></div></div>
    </article>
  );
}

function CartPage() {
  const { cart, cartTotal, changeQuantity } = useContext(CartContext);
  const orderTotal = cartTotal + (cartTotal > 0 && cartTotal < 399 ? 30 : 0);

  return (
    <PageShell eyebrow="YOUR LITTLE FEAST" title="Your basket" description="All the good stuff, in one place.">
      {cart.length === 0 ? <EmptyBasket /> : (
        <div className="cart-layout">
          <div className="cart-list">
            {cart.map((item) => <article className="cart-row" key={item.id}><img src={item.image} alt="" /><div className="cart-row-info"><h3>{item.name}</h3><p>{item.description}</p><strong>₹{item.price}</strong></div><div className="quantity-control"><button type="button" aria-label={`Remove one ${item.name}`} onClick={() => changeQuantity(item.id, -1, item)}><Minus size={15} /></button><span>{item.quantity}</span><button type="button" aria-label={`Add one ${item.name}`} onClick={() => changeQuantity(item.id, 1, item)}><Plus size={15} /></button></div><strong className="line-total">₹{item.price * item.quantity}</strong><button type="button" className="remove-item" aria-label={`Remove ${item.name}`} onClick={() => changeQuantity(item.id, -item.quantity, item)}><Trash2 size={17} /></button></article>)}
            <Link className="back-link" to="/"><ArrowLeft size={17} /> Keep exploring the menu</Link>
          </div>
          <aside className="order-summary"><h2>Order summary</h2><div className="summary-line"><span>Subtotal</span><span>₹{cartTotal}</span></div><div className="summary-line"><span>Delivery</span><span>{cartTotal >= 399 ? <span className="free-delivery">Free</span> : "₹30"}</span></div>{cartTotal < 399 && <p className="delivery-hint">Add ₹{399 - cartTotal} more for free delivery.</p>}<div className="summary-total"><strong>Total</strong><strong>₹{orderTotal}</strong></div><Link className="button button-primary checkout-button" to="/checkout">Continue to checkout <ArrowRight size={17} /></Link><p className="secure-note"><Heart size={14} /> Freshly prepared, always.</p></aside>
        </div>
      )}
    </PageShell>
  );
}

function EmptyBasket() {
  return <div className="empty-state"><span className="empty-icon"><ShoppingBag size={29} /></span><h2>Your basket is taking a little break</h2><p>Add something delicious and it’ll show up right here.</p><Link className="button button-primary" to="/">Find your next favourite <ArrowRight size={17} /></Link></div>;
}

function CheckoutPage({ setNotice }) {
  const { cart, cartTotal, clearCart } = useContext(CartContext);
  const navigate = useNavigate();
  const [error, setError] = useState("");

  function placeOrder(event) {
    event.preventDefault();
    if (!cart.length) {
      setError("Your basket is empty. Add a dish before checking out.");
      return;
    }
    const data = new FormData(event.currentTarget);
    const order = {
      id: `YL-${Date.now().toString().slice(-7)}`,
      customer: data.get("name").trim(),
      address: data.get("address").trim(),
      phone: data.get("phone").trim(),
      payment: data.get("payment"),
      items: cart.map(({ id, name, price, quantity }) => ({ id, name, price, quantity })),
      total: cartTotal + (cartTotal < 399 ? 30 : 0),
      status: "Order confirmed",
      placedAt: new Date().toISOString(),
    };
    const orders = readStoredJson("yumlicious-orders", []);
    if (!Array.isArray(orders)) {
      setError("Saved order history is invalid. Please clear the saved order data and try again.");
      return;
    }
    try {
      localStorage.setItem("yumlicious-orders", JSON.stringify([order, ...orders]));
    } catch (storageError) {
      console.error("Could not save the order to local storage.", storageError);
      setError("Your order could not be saved in this browser. Please enable browser storage and try again.");
      return;
    }
    clearCart();
    setNotice("Your order is confirmed — happy eating!");
    navigate("/orders");
  }

  if (!cart.length) return <PageShell eyebrow="ALMOST THERE" title="Ready when you are" description="Add a dish to your basket before checkout."><EmptyBasket /></PageShell>;

  return (
    <PageShell eyebrow="ALMOST THERE" title="Make it yours" description="A few details, then the good stuff is on its way.">
      <form className="checkout-layout" onSubmit={placeOrder}>
        <div className="checkout-form card-surface"><h2>Delivery details</h2><label>Full name<input name="name" autoComplete="name" placeholder="e.g. Khushi Singh" required /></label><label>Delivery address<textarea name="address" autoComplete="street-address" placeholder="House number, street, area" rows="3" required /></label><label>Phone number<input name="phone" autoComplete="tel" type="tel" minLength="10" placeholder="+91 98765 43210" required /></label><fieldset><legend>Payment method</legend><label className="radio-option"><input type="radio" name="payment" value="Cash on delivery" defaultChecked /> Cash on delivery <span>Pay when your food arrives</span></label><label className="radio-option"><input type="radio" name="payment" value="UPI" /> UPI <span>Pay safely at your door</span></label></fieldset>{error && <p className="form-error" role="alert">{error}</p>}<button className="button button-primary checkout-submit" type="submit">Place my order <ArrowRight size={17} /></button><p className="demo-note">Demo checkout: orders are saved in this browser only.</p></div>
        <aside className="order-summary"><h2>Your order</h2>{cart.map((item) => <div className="summary-line" key={item.id}><span>{item.quantity} × {item.name}</span><span>₹{item.price * item.quantity}</span></div>)}<div className="summary-line"><span>Delivery</span><span>{cartTotal >= 399 ? <span className="free-delivery">Free</span> : "₹30"}</span></div><div className="summary-total"><strong>Total</strong><strong>₹{cartTotal + (cartTotal < 399 ? 30 : 0)}</strong></div></aside>
      </form>
    </PageShell>
  );
}

function OrdersPage() {
  const orders = useMemo(() => {
    const saved = readStoredJson("yumlicious-orders", []);
    if (!Array.isArray(saved)) {
      console.error("Saved order history is invalid.");
      return [];
    }
    return saved;
  }, []);

  return (
    <PageShell eyebrow="A LITTLE SOMETHING TO LOOK FORWARD TO" title="Your orders" description="The best part of your day, right on schedule.">
      {orders.length === 0 ? <div className="empty-state"><span className="empty-icon"><Truck size={29} /></span><h2>No orders just yet</h2><p>Your next great meal is only a few taps away.</p><Link className="button button-primary" to="/">Explore the menu <ArrowRight size={17} /></Link></div> : <div className="orders-list">{orders.map((order) => <article className="order-card" key={order.id}><div className="order-card-top"><div><span className="eyebrow">ORDER {order.id}</span><h2>{order.status}</h2></div><span className="order-status"><Check size={15} /> Confirmed</span></div><p className="order-date">{new Date(order.placedAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</p><div className="order-items">{order.items.map((item) => { const legacyName = sampleDishes.find((dish) => dish.id === item.id)?.name; const name = item.name ?? legacyName ?? "Menu item"; return <span key={item.id}>{item.quantity} × {name}</span>; })}</div><div className="order-card-bottom"><span>Delivering to {order.customer} · {order.address}</span><strong>₹{order.total}</strong></div></article>)}</div>}
    </PageShell>
  );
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
    event.currentTarget.reset();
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

export default App;
