import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowRight, Plus, Trash2, Pencil, Play, CheckCircle2 } from "lucide-react";
import { api } from "../api/client.js";
import { useAuth } from "../auth/AuthContext.jsx";
import CartCard, { normalizeCartType } from "../components/CartCard.jsx";
import Modal from "../components/Modal.jsx";
import { Button, Currency, EmptyState, ErrorState, Field, LoadingState, PageHeader, SelectField } from "../components/UI.jsx";

const blankCart = { name: "", type: "normal", dailyRate: "", advance: "", description: "", status: "available" };

function CartForm({ initial, onSave, busy, error }) {
  const [values, setValues] = useState(initial || blankCart);
  function change(event) { setValues({ ...values, [event.target.name]: event.target.value }); }
  return <form className="modal-form" onSubmit={(event) => { event.preventDefault(); onSave(values); }}>
    <Field label="Cart name" name="name" value={values.name} onChange={change} placeholder="e.g. Greenfield classic cart" required minLength={2} />
    <SelectField label="Model" name="type" value={values.type} onChange={change}><option value="normal">Normal</option><option value="normal-with-glass">Normal with glass</option></SelectField>
    <div className="form-grid-two"><Field label="Daily rental (₹)" name="dailyRate" type="number" min="0" value={values.dailyRate} onChange={change} required /><Field label="Required advance (₹)" name="advance" type="number" min="0" value={values.advance} onChange={change} required /></div>
    <SelectField label="Availability" name="status" value={values.status} onChange={change} disabled={values.status === "rented"}><option value="available">Available</option><option value="maintenance">Maintenance</option><option value="rented" disabled>On rent (set via rental)</option></SelectField>
    <Field label="Description (optional)" name="description" value={values.description} onChange={change} placeholder="Details about equipment and setup" maxLength={500} />
    {error && <div className="form-error" role="alert">{error}</div>}
    <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save cart"}</Button>
  </form>;
}

function RentalForm({ carts, onSave, busy, error }) {
  const [cart, setCart] = useState("");
  const [customer, setCustomer] = useState("");
  const [advancePaid, setAdvancePaid] = useState("");
  const customersQuery = useQuery({ queryKey: ["customers"], queryFn: async () => (await api.get("/customers")).data.data });
  const customers = customersQuery.data || [];
  const selectedCart = carts.find((item) => item._id === cart);
  return <form className="modal-form" onSubmit={(event) => { event.preventDefault(); onSave({ cart, customer, ...(advancePaid ? { advancePaid: Number(advancePaid) } : {}) }); }}>
    <SelectField label="Available cart" value={cart} onChange={(event) => setCart(event.target.value)} required><option value="">Choose a cart</option>{carts.filter((item) => item.status === "available").map((item) => <option value={item._id} key={item._id}>{item.name} · ₹{item.dailyRate}/day</option>)}</SelectField>
    <SelectField label="Customer" value={customer} onChange={(event) => setCustomer(event.target.value)} required><option value="">Choose a customer</option>{customers.map((item) => <option value={item._id} key={item._id}>{item.name} · {item.phone}</option>)}</SelectField>
    {selectedCart && <div className="rental-advance-hint"><CheckCircle2 size={16} /> Required advance is <strong><Currency value={selectedCart.advance} /></strong>.</div>}
    <Field label="Advance received (₹)" type="number" min="0" value={advancePaid} placeholder={selectedCart ? String(selectedCart.advance) : "Defaults to cart advance"} onChange={(event) => setAdvancePaid(event.target.value)} />
    {error && <div className="form-error" role="alert">{error}</div>}
    <Button type="submit" disabled={busy || !carts.some((item) => item.status === "available") || !customers.length}>{busy ? "Starting rental…" : "Start rental"}</Button>
    {customersQuery.isError && <div className="form-error" role="alert">{customersQuery.error.response?.data?.message || "Couldn't load customers."}</div>}
    {customersQuery.isLoading && <span className="form-hint">Loading customers…</span>}
    {!customersQuery.isLoading && !customersQuery.isError && !customers.length && <span className="form-hint">Add a customer before starting a rental.</span>}
  </form>;
}

export default function CatalogPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [modal, setModal] = useState("");
  const [editing, setEditing] = useState(null);
  const [notice, setNotice] = useState("");
  const isOwner = user.role === "owner";
  const { data: carts = [], isLoading, isError, error, refetch } = useQuery({ queryKey: ["carts"], queryFn: async () => (await api.get("/carts")).data.data });
  const rentalsQuery = useQuery({ queryKey: ["rentals"], queryFn: async () => (await api.get("/rentals")).data.data, enabled: isOwner });
  const rentals = rentalsQuery.data || [];
  const invalidate = async () => {
    await Promise.all([queryClient.invalidateQueries({ queryKey: ["carts"] }), queryClient.invalidateQueries({ queryKey: ["public-carts"] }), queryClient.invalidateQueries({ queryKey: ["rentals"] }), queryClient.invalidateQueries({ queryKey: ["dashboard"] })]);
  };
  const saveCart = useMutation({
    mutationFn: (values) => editing ? api.patch(`/carts/${editing._id}`, values) : api.post("/carts", values),
    onSuccess: async () => { await invalidate(); setModal(""); setEditing(null); setNotice(editing ? "Cart details updated." : "Cart added to your inventory."); },
  });
  const deleteCart = useMutation({ mutationFn: (id) => api.delete(`/carts/${id}`), onSuccess: async () => { await invalidate(); setNotice("Cart removed from inventory."); } });
  const startRental = useMutation({
    mutationFn: (values) => api.post("/rentals", values),
    onSuccess: async () => { await invalidate(); setModal(""); setNotice("Rental started. The cart is now marked as on rent."); },
  });
  const closeRental = useMutation({
    mutationFn: (id) => api.patch(`/rentals/${id}/close`),
    onSuccess: async () => { await invalidate(); setNotice("Rental closed. The cart is available again."); },
  });
  if (isLoading) return <LoadingState />;
  if (isError) return <ErrorState error={error} onRetry={refetch} />;
  if (isOwner && rentalsQuery.isLoading) return <LoadingState />;
  if (isOwner && rentalsQuery.isError) return <ErrorState error={rentalsQuery.error} onRetry={rentalsQuery.refetch} />;
  return <>
    <PageHeader eyebrow="YOUR FLEET" title="Cart inventory" description="Keep an eye on every cart, its availability and daily rate." action={isOwner && <div className="header-actions"><Button variant="outline" onClick={() => { setNotice(""); setModal("rental"); }}><Play size={16} /> Start rental</Button><Button onClick={() => { setEditing(null); setNotice(""); setModal("cart"); }}><Plus size={17} /> Add cart</Button></div>} />
    {notice && <div className="success-banner" role="status">{notice}<button onClick={() => setNotice("")} aria-label="Dismiss">×</button></div>}
    {isOwner && carts.length > 0 && <div className="inventory-toolbar"><span>{carts.length} {carts.length === 1 ? "cart" : "carts"} in your fleet</span><span className="inventory-summary"><i /> {carts.filter((cart) => cart.status === "available").length} available</span></div>}
    {isOwner && rentals.filter((rental) => rental.status === "active").length > 0 && <section className="panel data-panel rental-management"><div className="rental-panel-heading"><div><span className="eyebrow">CURRENTLY OUT</span><h2>Active rentals</h2></div><span>{rentals.filter((rental) => rental.status === "active").length} active</span></div><div className="table-scroll"><table className="data-table"><thead><tr><th>Customer</th><th>Cart</th><th>Started</th><th>Rent due</th><th /></tr></thead><tbody>{rentals.filter((rental) => rental.status === "active").map((rental) => <tr key={rental._id}><td><strong>{rental.customer?.name || "Customer"}</strong></td><td>{rental.cart?.name || "Cart"}</td><td>{new Date(rental.startDate).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</td><td><strong className={rental.outstanding ? "due-amount" : "settled-amount"}><Currency value={rental.outstanding} /></strong></td><td><Button variant="outline" className="table-button" disabled={Boolean(rental.outstanding) || closeRental.isPending} onClick={() => { if (window.confirm(`Close the rental for ${rental.customer?.name || "this customer"}?`)) closeRental.mutate(rental._id); }}>Close rental</Button></td></tr>)}</tbody></table></div></section>}
    {closeRental.isError && <div className="form-error page-error" role="alert">{closeRental.error.response?.data?.message || "Couldn't close this rental."}</div>}
    {carts.length ? <div className="catalog-grid workspace-catalog-grid">{carts.map((cart, index) => <div className="inventory-card-wrap" key={cart._id}><CartCard cart={cart} index={index} />{isOwner && <div className="inventory-actions"><button onClick={() => { setEditing(cart); setNotice(""); setModal("cart"); }}><Pencil size={15} /> Edit details</button><button className="danger-action" disabled={cart.status === "rented"} onClick={() => { if (window.confirm(`Remove ${cart.name} from inventory?`)) deleteCart.mutate(cart._id); }}><Trash2 size={15} /> Remove</button></div>}</div>)}</div> : <EmptyState title="Your cart collection starts here" description="Add your first pushcart to keep daily rates and availability in one place." action={isOwner && <Button onClick={() => setModal("cart")}><Plus size={16} /> Add your first cart</Button>} />}
    {deleteCart.isError && <div className="form-error page-error" role="alert">{deleteCart.error.response?.data?.message || "Couldn't remove cart."}</div>}
    <Modal open={modal === "cart"} onClose={() => { setModal(""); saveCart.reset(); }} title={editing ? "Update cart details" : "Add a cart"} description="Set the rental terms and availability for this cart."><CartForm key={editing?._id || "new"} initial={editing ? { ...editing, type: normalizeCartType(editing.type), dailyRate: String(editing.dailyRate), advance: String(editing.advance) } : blankCart} onSave={(values) => saveCart.mutate({ ...values, dailyRate: Number(values.dailyRate), advance: Number(values.advance) })} busy={saveCart.isPending} error={saveCart.error?.response?.data?.message} /></Modal>
    <Modal open={modal === "rental"} onClose={() => { setModal(""); startRental.reset(); }} title="Start a rental" description="Assign an available cart to a customer."><RentalForm carts={carts} onSave={(values) => startRental.mutate(values)} busy={startRental.isPending} error={startRental.error?.response?.data?.message} /></Modal>
  </>;
}
