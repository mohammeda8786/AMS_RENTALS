import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowDownToLine, Check, Plus, Wallet } from "lucide-react";
import { api } from "../api/client.js";
import { useAuth } from "../auth/AuthContext.jsx";
import { Button, Currency, EmptyState, ErrorState, Field, LoadingState, PageHeader, SelectField } from "../components/UI.jsx";
import Modal from "../components/Modal.jsx";

function printReceipt(payment) {
  const win = window.open("", "_blank", "width=520,height=640");
  if (!win) return false;
  win.opener = null;
  const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]);
  const name = escapeHtml(payment.rental?.customer?.name || "Customer");
  const cartName = escapeHtml(payment.rental?.cart?.name || "Rental cart");
  const logoUrl = new URL("/images/ams-rentals-logo.png", window.location.origin).href;
  const method = escapeHtml(payment.method);
  const amount = Number(payment.amount).toLocaleString("en-IN");
  const receiptId = escapeHtml(payment._id);
  const paidAt = escapeHtml(new Date(payment.paidAt).toLocaleString("en-IN"));
  win.document.write(`<html><head><title>Payment receipt</title><style>body{font:16px Arial;color:#0f172a;padding:36px}.receipt{border:1px solid #dbe5df;border-radius:16px;padding:26px}.brand{display:block;width:170px;height:110px;object-fit:contain}.label{color:#617068;font-size:13px;margin-top:12px}.amount{font-size:32px;font-weight:bold;margin:8px 0}.line{border-top:1px solid #e6ece8;margin:18px 0}</style></head><body><div class="receipt"><img class="brand" src="${logoUrl}" alt="AMS Rentals"><div class="label">PAYMENT RECEIPT</div><div class="amount">₹${amount}</div><div class="line"></div><p><b>Received from</b><br>${name}</p><p><b>Rental</b><br>${cartName}</p><p><b>Payment method</b><br>${method.toUpperCase()}</p><p><b>Paid on</b><br>${paidAt}</p><p><b>Receipt ID</b><br>${receiptId}</p><div class="line"></div><small>Thank you. Keep this receipt for your records.</small></div><script>window.onload=()=>window.print()</script></body></html>`);
  win.document.close();
  return true;
}

export default function PaymentsPage() {
  const { user } = useAuth();
  const ownerCanCollect = user.role === "owner" || user.role === "collector";
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [rental, setRental] = useState("");
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("cash");
  const [printError, setPrintError] = useState("");
  const [notice, setNotice] = useState("");
  const { data: payments = [], isLoading, isError, error, refetch } = useQuery({ queryKey: ["payments"], queryFn: async () => (await api.get("/payments")).data.data });
  const rentalsQuery = useQuery({ queryKey: ["rentals"], queryFn: async () => (await api.get("/rentals")).data.data, enabled: ownerCanCollect });
  const rentals = rentalsQuery.data || [];
  const save = useMutation({
    mutationFn: (values) => api.post("/payments", values),
    onSuccess: async () => {
      await Promise.all([queryClient.invalidateQueries({ queryKey: ["payments"] }), queryClient.invalidateQueries({ queryKey: ["rentals"] }), queryClient.invalidateQueries({ queryKey: ["dashboard"] })]);
      setOpen(false); setAmount(""); setRental("");
      setNotice("Payment recorded. Its receipt is ready in the payment history.");
    },
  });
  if (isLoading) return <LoadingState />;
  if (isError) return <ErrorState error={error} onRetry={refetch} />;
  if (ownerCanCollect && rentalsQuery.isError) return <ErrorState error={rentalsQuery.error} onRetry={rentalsQuery.refetch} />;
  if (ownerCanCollect && rentalsQuery.isLoading) return <LoadingState />;
  const activeRentals = rentals.filter((item) => item.status === "active" && item.outstanding > 0);
  return <>
    <PageHeader eyebrow={user.role === "customer" ? "YOUR PAYMENT RECORDS" : "CASH FLOW"} title={user.role === "customer" ? "Payment receipts" : "Payments & collections"} description={user.role === "customer" ? "Your recorded payments and printable receipts." : "Record received rent and keep a clear receipt trail."} action={ownerCanCollect && <Button onClick={() => { save.reset(); setOpen(true); }} disabled={!activeRentals.length}><Plus size={17} /> Record payment</Button>} />
    {notice && <div className="success-banner" role="status">{notice}<button onClick={() => setNotice("")} aria-label="Dismiss">×</button></div>}
    {printError && <div className="error-state" role="status">{printError}<button className="text-button" onClick={() => setPrintError("")}>Dismiss</button></div>}
    {payments.length ? <section className="panel data-panel"><div className="table-scroll"><table className="data-table"><thead><tr><th>Receipt</th><th>Customer</th><th>Rental</th><th>Date</th><th>Method</th><th>Amount</th><th /></tr></thead><tbody>{payments.map((payment) => <tr key={payment._id}><td><span className="receipt-code">#{payment._id.slice(-6).toUpperCase()}</span></td><td>{payment.rental?.customer?.name || "Customer"}</td><td>{payment.rental?.cart?.name || "Rental"}</td><td>{new Date(payment.paidAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</td><td><span className="method-chip"><Check size={13} /> {payment.method.toUpperCase()}</span></td><td><strong className="table-amount"><Currency value={payment.amount} /></strong></td><td><button className="icon-button row-action" aria-label={`Print receipt for ₹${payment.amount}`} onClick={() => { setPrintError(""); if (!printReceipt(payment)) setPrintError("Allow pop-ups in your browser to print this receipt."); }}><ArrowDownToLine size={17} /></button></td></tr>)}</tbody></table></div></section> : <EmptyState title="No payments recorded yet" description={ownerCanCollect ? "When rent is collected, add it here to create a receipt." : "Your payment receipts will be available here after a collection."} action={ownerCanCollect && <Button onClick={() => setOpen(true)} disabled={!activeRentals.length}><Plus size={16} /> Record payment</Button>} />}
    <Modal open={open} onClose={() => setOpen(false)} title="Record a payment" description="Enter the amount received. A receipt will be saved to this rental’s history.">
      <form className="modal-form" onSubmit={(event) => { event.preventDefault(); save.mutate({ rental, amount: Number(amount), method }); }}>
        <SelectField label="Customer / rental" value={rental} onChange={(event) => setRental(event.target.value)} required><option value="">Choose a rental</option>{activeRentals.map((item) => <option value={item._id} key={item._id}>{item.customer?.name} · {item.cart?.name} · ₹{item.outstanding} due</option>)}</SelectField>
        <Field label="Amount received (₹)" type="number" min="1" step="1" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="Enter amount" required />
        <SelectField label="Payment method" value={method} onChange={(event) => setMethod(event.target.value)}><option value="cash">Cash</option><option value="upi">UPI</option><option value="bank">Bank transfer</option></SelectField>
        {save.isError && <div className="form-error" role="alert">{save.error.response?.data?.message || "Couldn't record payment."}</div>}
        <Button type="submit" disabled={save.isPending || !activeRentals.length}>{save.isPending ? "Recording payment…" : <><Wallet size={16} /> Save payment</>}</Button>
      </form>
    </Modal>
  </>;
}
