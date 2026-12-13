import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { KeyRound, Pencil, Plus, Trash2, UsersRound } from "lucide-react";
import { api } from "../api/client.js";
import { DEMO_MODE } from "../config/demo.js";
import { Button, EmptyState, ErrorState, Field, LoadingState, PageHeader, SelectField } from "../components/UI.jsx";
import Modal from "../components/Modal.jsx";

function CustomerForm({ initial, collectors, onSave, busy, error }) {
  const [values, setValues] = useState(initial || { name: "", email: "", phone: "", address: "", language: "en", assignedCollector: "" });
  function change(event) { setValues({ ...values, [event.target.name]: event.target.value }); }
  return <form className="modal-form" onSubmit={(event) => {
    event.preventDefault();
    const body = { ...values };
    onSave(body);
  }}>
    <Field label="Full name" name="name" value={values.name} onChange={change} required minLength={2} placeholder="Customer name" />
    <Field label="Email address (optional)" name="email" type="email" value={values.email || ""} onChange={change} placeholder="name@example.com" />
    <Field label="Phone number" name="phone" type="tel" inputMode="tel" value={values.phone} onChange={change} required minLength={8} placeholder="Mobile number" />
    <Field label="Address (optional)" name="address" value={values.address || ""} onChange={change} placeholder="Area, street or landmark" maxLength={300} />
    <SelectField label="Preferred language" name="language" value={values.language || "en"} onChange={change}><option value="en">English</option><option value="ta">தமிழ்</option></SelectField>
    <SelectField label="Assigned collector" name="assignedCollector" value={values.assignedCollector?._id || values.assignedCollector || ""} onChange={change}><option value="">Not assigned</option>{collectors.map((collector) => <option value={collector._id} key={collector._id}>{collector.name}</option>)}</SelectField>
    {error && <div className="form-error" role="alert">{error}</div>}
    <Button type="submit" disabled={busy}>{busy ? "Saving…" : initial ? "Save changes" : "Save customer"}</Button>
  </form>;
}

function CollectorForm({ onSave, busy, error, demoMode }) {
  return <form className="modal-form" onSubmit={(event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const phone = String(data.get("phone") || "").trim();
    onSave({
      name: data.get("name"),
      email: data.get("email"),
      ...(phone ? { phone } : {}),
      role: "collector",
    });
  }}>
    <Field label="Full name" name="name" required minLength={2} placeholder="Collector name" />
    <Field label="Email address" name="email" type="email" required={!demoMode} placeholder="name@example.com" />
    <Field label="Phone number (optional)" name="phone" type="tel" placeholder="Mobile number" />
    {!demoMode && <p className="form-hint">Give the collector their one-time activation credential in person. They choose their own password.</p>}
    {error && <div className="form-error" role="alert">{error}</div>}
    <Button type="submit" disabled={busy}>{busy ? "Saving…" : demoMode ? "Add collector" : "Create collector account"}</Button>
  </form>;
}

export default function CustomersPage() {
  const queryClient = useQueryClient();
  const [modal, setModal] = useState("");
  const [editing, setEditing] = useState(null);
  const [notice, setNotice] = useState("");
  const [issuedCredential, setIssuedCredential] = useState(null);
  const { data: customers = [], isLoading, isError, error, refetch } = useQuery({ queryKey: ["customers"], queryFn: async () => (await api.get("/customers")).data.data });
  const collectorsQuery = useQuery({ queryKey: ["collectors"], queryFn: async () => (await api.get("/users?role=collector")).data.data });
  const collectors = collectorsQuery.data || [];
  const refresh = async () => {
    await Promise.all([queryClient.invalidateQueries({ queryKey: ["customers"] }), queryClient.invalidateQueries({ queryKey: ["collectors"] })]);
  };
  const saveCustomer = useMutation({
    mutationFn: (values) => editing ? api.patch(`/customers/${editing._id}`, values) : api.post("/customers", values),
    onSuccess: async () => { await refresh(); setModal(""); setEditing(null); setNotice(editing ? "Customer details updated." : "Customer added."); },
  });
  const deleteCustomer = useMutation({ mutationFn: (id) => api.delete(`/customers/${id}`), onSuccess: async () => { await refresh(); setNotice("Customer removed."); } });
  const createCollector = useMutation({
    mutationFn: (values) => DEMO_MODE
      ? api.post("/users", values)
      : api.post("/auth/credentials", { action: "activate", ...values }),
    onSuccess: async (response) => {
      await refresh();
      setModal("");
      if (DEMO_MODE) {
        setNotice("Collector added to the demo business.");
        setIssuedCredential(null);
      } else {
        setNotice("Collector account prepared. Hand over this activation credential in person.");
        setIssuedCredential(response.data.data);
      }
    },
  });
  const issueCustomerAccess = useMutation({
    mutationFn: ({ customerId, email }) => api.post("/auth/credentials", { action: "activate", role: "customer", customerId, email }),
    onSuccess: (response) => {
      if (response.data.data.linked) {
        setNotice("Customer linked to their existing account. They can sign in with their current email and password.");
        setIssuedCredential(null);
        return;
      }
      setNotice("Customer access prepared. Hand over this activation credential in person.");
      setIssuedCredential(response.data.data);
    },
  });
  if (isLoading) return <LoadingState />;
  if (isError) return <ErrorState error={error} onRetry={refetch} />;
  if (collectorsQuery.isLoading) return <LoadingState label="Loading your collectors…" />;
  if (collectorsQuery.isError) return <ErrorState error={collectorsQuery.error} onRetry={collectorsQuery.refetch} />;
  return <>
    <PageHeader eyebrow="PEOPLE MAKE THE BUSINESS" title="Customers" description="Keep customer details and collection assignments up to date." action={<div className="header-actions"><Button variant="outline" onClick={() => { createCollector.reset(); setModal("collector"); }}><UsersRound size={16} /> Add collector</Button><Button onClick={() => { setEditing(null); saveCustomer.reset(); setModal("customer"); }}><Plus size={17} /> Add customer</Button></div>} />
    {notice && <div className="success-banner credential-banner" role="status"><div><strong>{notice}</strong>{issuedCredential && <><p>One-time credential — share it directly with the person:</p><code>{issuedCredential.credential}</code><small>Expires {new Date(issuedCredential.expiresAt).toLocaleString()}</small></>}</div><button onClick={() => { setNotice(""); setIssuedCredential(null); }} aria-label="Dismiss">×</button></div>}
    {issueCustomerAccess.isError && <div className="form-error page-error" role="alert">{issueCustomerAccess.error.response?.data?.message || "Couldn't prepare customer access."}</div>}
    {customers.length ? <section className="panel data-panel"><div className="table-scroll"><table className="data-table"><thead><tr><th>Customer</th><th>Email</th><th>Phone</th><th>Address</th><th>Collector</th><th>Language</th><th>Actions</th></tr></thead><tbody>{customers.map((customer) => <tr key={customer._id}><td><div className="table-person"><span className="table-avatar">{customer.name[0]?.toUpperCase()}</span><strong>{customer.name}</strong></div></td><td>{customer.email || "—"}</td><td><a href={`tel:${customer.phone}`}>{customer.phone}</a></td><td>{customer.address || "—"}</td><td>{customer.assignedCollector?.name || "Unassigned"}</td><td><span className="language-chip">{customer.language === "ta" ? "தமிழ்" : "English"}</span></td><td><div className="row-actions">{!DEMO_MODE && <button className="icon-button row-action" aria-label={`Prepare digital access for ${customer.name}`} title={customer.email ? "Optional digital access" : "Add an email address before preparing access"} disabled={issueCustomerAccess.isPending || !customer.email} onClick={() => issueCustomerAccess.mutate({ customerId: customer._id, email: customer.email })}><KeyRound size={15} /></button>}<button className="icon-button row-action" aria-label={`Edit ${customer.name}`} onClick={() => { setEditing({ ...customer, assignedCollector: customer.assignedCollector?._id || "" }); saveCustomer.reset(); setModal("customer"); }}><Pencil size={15} /></button><button className="icon-button row-action danger-icon" aria-label={`Remove ${customer.name}`} onClick={() => { if (window.confirm(`Remove ${customer.name}? Customers with rental history cannot be removed.`)) deleteCustomer.mutate(customer._id); }}><Trash2 size={15} /></button></div></td></tr>)}</tbody></table></div></section> : <EmptyState title="Your customer list is ready to grow" description="Add a customer to get rentals and collections organised from day one." action={<Button onClick={() => setModal("customer")}><Plus size={16} /> Add customer</Button>} />}
    {deleteCustomer.isError && <div className="form-error page-error" role="alert">{deleteCustomer.error.response?.data?.message || "Couldn't remove customer."}</div>}
    <section className="team-section"><div className="team-section-heading"><div><span className="eyebrow">YOUR COLLECTION TEAM</span><h2>Collectors</h2></div><span>{collectors.length} active</span></div>{collectors.length ? <div className="collector-team-list">{collectors.map((collector) => <div className="collector-team-item" key={collector._id}><span className="table-avatar">{collector.name[0]?.toUpperCase()}</span><div><strong>{collector.name}</strong><span>{collector.email || collector.phone}</span></div><span className="status-badge status-available">Active</span></div>)}</div> : <div className="team-empty">No collectors added yet. Create an account to assign collection routes.</div>}</section>
    <Modal open={modal === "customer"} onClose={() => setModal("")} title={editing ? "Update customer" : "Add a customer"} description="Save their contact details and assign collections if needed."><CustomerForm key={editing?._id || "new"} initial={editing} collectors={collectors} onSave={(values) => saveCustomer.mutate(values)} busy={saveCustomer.isPending} error={saveCustomer.error?.response?.data?.message} /></Modal>
    <Modal open={modal === "collector"} onClose={() => setModal("")} title="Add a collector" description={DEMO_MODE ? "Add a collector to this local demo business." : "Create a role-based account for a member of your collection team."}><CollectorForm demoMode={DEMO_MODE} onSave={(values) => createCollector.mutate(values)} busy={createCollector.isPending} error={createCollector.error?.response?.data?.message} /></Modal>
  </>;
}
