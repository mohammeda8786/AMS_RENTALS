import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { motion, useMotionValue, useSpring } from "framer-motion";
import { ArrowUpRight, BadgeIndianRupee, Boxes, CalendarDays, CircleDollarSign, Plus, Wallet, Clock3 } from "lucide-react";
import { Link } from "react-router-dom";
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api } from "../api/client.js";
import { useAuth } from "../auth/AuthContext.jsx";
import { Button, Currency, EmptyState, ErrorState, LoadingState, PageHeader, StatusBadge } from "../components/UI.jsx";
import Modal from "../components/Modal.jsx";
import { Field, SelectField } from "../components/UI.jsx";

const colors = ["#10b981", "#f59e0b", "#94a3b8"];

function AnimatedValue({ value, currency = false }) {
  const motionValue = useMotionValue(0);
  const spring = useSpring(motionValue, { stiffness: 72, damping: 22 });
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const unsubscribe = spring.on("change", setShown);
    motionValue.set(Number(value || 0));
    return unsubscribe;
  }, [motionValue, spring, value]);
  return <>{currency && "₹"}{Math.round(shown).toLocaleString("en-IN")}</>;
}

function OwnerDashboard() {
  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: ["dashboard"], queryFn: async () => (await api.get("/dashboard/summary")).data.data });
  if (isLoading) return <LoadingState />;
  if (isError) return <ErrorState error={error} onRetry={refetch} />;
  const stats = [
    { title: "Monthly revenue", value: data.monthlyRevenue, currency: true, note: "Payments received this month", icon: CircleDollarSign, tone: "mint" },
    { title: "Active rentals", value: data.activeRentals, note: "Carts currently with customers", icon: Boxes, tone: "blue" },
    { title: "Available carts", value: `${data.availableCarts}/${data.totalCarts}`, note: "Ready to start earning", icon: BadgeIndianRupee, tone: "gold" },
    { title: "Outstanding rent", value: data.outstandingRent, currency: true, note: "Across active rentals", icon: Wallet, tone: "rose" },
  ];
  return (
    <>
      <PageHeader eyebrow="YOUR BUSINESS AT A GLANCE" title="Good morning." description="Here’s what’s happening with your rentals today." action={<Link className="button button-primary" to="/app/carts"><Plus size={17} /> Add a cart</Link>} />
      <div className="stats-grid">{stats.map(({ title, value, currency, note, icon: Icon, tone }, index) => <motion.article key={title} className="stat-card" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.06 }}><div className={`stat-icon stat-${tone}`}><Icon size={20} /></div><div className="stat-title">{title}</div><strong className="stat-value">{typeof value === "number" ? <AnimatedValue value={value} currency={currency} /> : value}</strong><span className="stat-note">{note}</span></motion.article>)}</div>
      <div className="dashboard-charts">
        <section className="panel revenue-panel"><div className="panel-heading"><div><span className="eyebrow">CASH FLOW</span><h2>Revenue over time</h2></div><span className="chart-period"><CalendarDays size={15} /> Last 6 months</span></div><div className="chart-wrap"><ResponsiveContainer width="100%" height="100%"><AreaChart data={data.revenueByMonth} margin={{ top: 12, right: 12, left: -18, bottom: 0 }}><defs><linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#10b981" stopOpacity={0.22} /><stop offset="95%" stopColor="#10b981" stopOpacity={0.01} /></linearGradient></defs><CartesianGrid stroke="#eef2ef" vertical={false} /><XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: "#82918a", fontSize: 12 }} dy={10} /><YAxis axisLine={false} tickLine={false} tick={{ fill: "#82918a", fontSize: 11 }} tickFormatter={(value) => value >= 1000 ? `₹${value / 1000}k` : `₹${value}`} /><Tooltip formatter={(value) => [`₹${Number(value).toLocaleString("en-IN")}`, "Revenue"]} contentStyle={{ border: "1px solid #e8eee9", borderRadius: 12, boxShadow: "0 10px 24px #153c2610" }} /><Area type="monotone" dataKey="revenue" stroke="#0f9f72" strokeWidth={2.5} fill="url(#revenueFill)" activeDot={{ r: 5, fill: "#064e3b" }} /></AreaChart></ResponsiveContainer></div></section>
        <section className="panel inventory-panel"><div className="panel-heading"><div><span className="eyebrow">INVENTORY</span><h2>Cart availability</h2></div><Link className="panel-link" to="/app/carts">View all <ArrowUpRight size={15} /></Link></div><div className="inventory-chart">{data.totalCarts ? <ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={data.inventory} dataKey="count" nameKey="status" innerRadius={58} outerRadius={78} paddingAngle={4} stroke="none">{data.inventory.map((entry, index) => <Cell key={entry.status} fill={colors[index]} />)}</Pie><Tooltip formatter={(value, name) => [value, name]} /></PieChart></ResponsiveContainer> : <div className="chart-empty">Add your first cart to see inventory</div>}<div className="inventory-center"><strong>{data.totalCarts}</strong><span>Total carts</span></div></div><div className="inventory-legend">{data.inventory.map((entry, index) => <span key={entry.status}><i style={{ backgroundColor: colors[index] }} />{entry.status}<strong>{entry.count}</strong></span>)}</div></section>
      </div>
      <div className="dashboard-lower">
        <section className="panel activity-panel"><div className="panel-heading"><div><span className="eyebrow">LATEST ACTIVITY</span><h2>Recent payments</h2></div><Link className="panel-link" to="/app/payments">All payments <ArrowUpRight size={15} /></Link></div>{data.recentPayments.length ? <div className="activity-list">{data.recentPayments.map((payment) => <div className="activity-row" key={payment._id}><span className="activity-avatar"><Wallet size={17} /></span><div className="activity-copy"><strong>{payment.rental?.customer?.name || "Customer payment"}</strong><span>{payment.rental?.cart?.name || "Rental"} · {new Date(payment.paidAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span></div><strong className="activity-amount">+<Currency value={payment.amount} /></strong></div>)}</div> : <EmptyState title="No collections yet" description="Recorded payments will appear here." />}</section>
        <section className="panel collection-panel"><div className="panel-heading"><div><span className="eyebrow">KEEP THINGS MOVING</span><h2>Upcoming collections</h2></div><Clock3 size={18} className="muted-icon" /></div>{data.upcomingCollections.length ? <div className="collection-list">{data.upcomingCollections.map((item) => <div className="collection-row" key={item.id}><span className="collection-dot" /><div><strong>{item.customer}</strong><span>{item.cart}</span></div><strong><Currency value={item.outstanding} /></strong></div>)}</div> : <p className="quiet-note">No outstanding collections right now. You’re all caught up.</p>}</section>
      </div>
    </>
  );
}

const translations = {
  en: { title: "Your rentals", subtitle: "A simple view of your cart and daily payments.", balance: "Rent outstanding", rentals: "Active rentals", payments: "Payment history", paid: "Paid so far", empty: "No active rentals are linked to your account yet." },
  ta: { title: "உங்கள் வாடகைகள்", subtitle: "உங்கள் வண்டி மற்றும் தினசரி கட்டணங்களின் எளிய விவரம்.", balance: "செலுத்த வேண்டிய வாடகை", rentals: "செயலில் உள்ள வாடகைகள்", payments: "கட்டண வரலாறு", paid: "இதுவரை செலுத்தியது", empty: "உங்கள் கணக்குடன் செயலில் உள்ள வாடகைகள் இன்னும் இணைக்கப்படவில்லை." },
};

function CustomerDashboard() {
  const [language, setLanguage] = useState("en");
  const text = translations[language];
  const { data: customerRecords = [], isLoading: customerLoading, isError: customerError, error: customerErrorValue, refetch: refetchCustomer } = useQuery({ queryKey: ["customers"], queryFn: async () => (await api.get("/customers")).data.data });
  const preferredLanguage = customerRecords[0]?.language;
  const { data: rentals, isLoading, isError, error, refetch } = useQuery({ queryKey: ["rentals"], queryFn: async () => (await api.get("/rentals")).data.data });
  useEffect(() => {
    if (preferredLanguage) setLanguage(preferredLanguage);
  }, [preferredLanguage]);
  if (isLoading || customerLoading) return <LoadingState />;
  if (isError) return <ErrorState error={error} onRetry={refetch} />;
  if (customerError) return <ErrorState error={customerErrorValue} onRetry={refetchCustomer} />;
  const outstanding = rentals.reduce((sum, rental) => sum + rental.outstanding, 0);
  const paid = rentals.reduce((sum, rental) => sum + rental.paid, 0);
  return <div className="simple-dashboard" lang={language === "ta" ? "ta" : "en"}><div className="simple-topline"><span className="eyebrow">VANDIRENT CUSTOMER</span><button className="language-toggle" onClick={() => setLanguage(language === "en" ? "ta" : "en")}>{language === "en" ? "தமிழ்" : "English"}</button></div><PageHeader title={text.title} description={text.subtitle} /><div className="customer-summary"><div className="customer-balance"><span>{text.balance}</span><strong><Currency value={outstanding} /></strong><small>{text.paid}: <Currency value={paid} /></small></div><div className="customer-rentals"><span>{text.rentals}</span><strong>{rentals.filter((rental) => rental.status === "active").length}</strong><span>{text.payments} <Link to="/app/payments">View receipts <ArrowUpRight size={14} /></Link></span></div></div><h2 className="simple-section-title">{text.rentals}</h2>{rentals.length ? <div className="customer-rental-list">{rentals.map((rental) => <article key={rental._id} className="customer-rental-card"><div><div className="customer-rental-heading"><h3>{rental.cart?.name || "Rental cart"}</h3><StatusBadge status={rental.status} /></div><p>{new Date(rental.startDate).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })} · <Currency value={rental.dailyRate} /> / day</p></div><div className="customer-rental-outstanding"><span>{text.balance}</span><strong><Currency value={rental.outstanding} /></strong></div></article>)}</div> : <EmptyState title={text.title} description={text.empty} />}</div>;
}

function CollectorDashboard() {
  const { data: rentals, isLoading, isError, error, refetch } = useQuery({ queryKey: ["rentals"], queryFn: async () => (await api.get("/rentals")).data.data });
  if (isLoading) return <LoadingState />;
  if (isError) return <ErrorState error={error} onRetry={refetch} />;
  const outstanding = rentals.reduce((sum, rental) => sum + rental.outstanding, 0);
  const customers = new Set(rentals.map((rental) => rental.customer?._id)).size;
  return <div className="collector-dashboard"><PageHeader eyebrow="YOUR COLLECTION ROUTE" title="Today’s collections" description="Your assigned customers and their current rental balances." action={<Link className="button button-primary" to="/app/payments"><Plus size={17} /> Record payment</Link>} /><div className="collector-kpis"><div className="collector-kpi"><span>Assigned customers</span><strong>{customers}</strong></div><div className="collector-kpi"><span>Outstanding rent</span><strong><Currency value={outstanding} /></strong></div><div className="collector-kpi"><span>Active rentals</span><strong>{rentals.length}</strong></div></div>{rentals.length ? <div className="collector-cards">{rentals.map((rental) => <article className="collector-card" key={rental._id}><div className="collector-card-top"><div className="collector-customer-avatar">{(rental.customer?.name || "C")[0].toUpperCase()}</div><div><h3>{rental.customer?.name || "Customer"}</h3><a href={`tel:${rental.customer?.phone}`}>{rental.customer?.phone}</a></div><StatusBadge status={rental.status} /></div><div className="collector-card-bottom"><div><span>Outstanding rent</span><strong><Currency value={rental.outstanding} /></strong></div><Link className="button button-primary" to="/app/payments"><Wallet size={17} /> Collect payment</Link></div></article>)}</div> : <EmptyState title="No customers assigned" description="Your assigned active rentals will show here." />}</div>;
}

export default function DashboardPage() {
  const { user } = useAuth();
  if (user.role === "customer") return <CustomerDashboard />;
  if (user.role === "collector") return <CollectorDashboard />;
  return <OwnerDashboard />;
}
