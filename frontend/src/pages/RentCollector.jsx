import { useCallback, useEffect, useMemo, useState } from "react";
import { getRentalAccounts, recordCollectionPayment } from "../api/accounting.js";
import { Currency, ErrorState } from "../components/UI.jsx";
import { useLanguage } from "../i18n/LanguageContext.jsx";

const formatIstDate = (date, language) => new Intl.DateTimeFormat(language === "ta" ? "ta-IN" : "en-IN", {
  timeZone: "Asia/Kolkata",
  dateStyle: "medium",
  timeStyle: "short",
}).format(date);

function getErrorMessage(error) {
  return error.response?.data?.message || error.message || "Could not complete the request.";
}

export default function RentCollector() {
  const { language, t } = useLanguage();
  const [accounts, setAccounts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [savingRentalId, setSavingRentalId] = useState("");
  const [error, setError] = useState(null);
  const [formError, setFormError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const loadAccounts = useCallback(async () => {
    try {
      setAccounts(await getRentalAccounts());
      setError(null);
    } catch (requestError) {
      setError(requestError);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAccounts();
    const intervalId = window.setInterval(loadAccounts, 60_000);
    return () => window.clearInterval(intervalId);
  }, [loadAccounts]);

  const outstandingAccounts = useMemo(
    () => accounts.filter((account) => account.outstanding > 0),
    [accounts]
  );
  const ledger = useMemo(
    () => accounts.flatMap((account) => (account.payments || []).map((payment) => ({
      ...payment,
      account,
    }))).sort((a, b) => new Date(b.paidAt) - new Date(a.paidAt)),
    [accounts]
  );
  const totalCollected = ledger.reduce((sum, payment) => sum + payment.amount, 0);

  async function handleSubmit(event, account) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const amount = Number(formData.get("amount"));
    const mode = String(formData.get("mode") || "");

    setFormError("");
    setSuccessMessage("");
    if (!Number.isFinite(amount) || amount <= 0) {
      setFormError(t("Enter a valid payment amount."));
      return;
    }
    if (amount > account.outstanding) {
      setFormError(t("Payment cannot be more than the outstanding balance."));
      return;
    }

    setSavingRentalId(account._id);
    try {
      await recordCollectionPayment(account._id, { amount, mode });
      form.reset();
      setSuccessMessage(t("Payment recorded and the renter balance updated."));
      await loadAccounts();
    } catch (requestError) {
      setFormError(t(getErrorMessage(requestError)));
    } finally {
      setSavingRentalId("");
    }
  }

  return (
    <section className="catalogue-page min-h-screen px-5 pb-16 sm:px-8" lang={language}>
      <header className="mx-auto max-w-7xl pb-8 pt-8 sm:pb-10 sm:pt-12">
        <p className="catalogue-eyebrow">{t("OWNER WORKSPACE")}</p>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">{t("Rent Collector")}</h1>
        <p className="mt-4 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
          {t("Record cash or online collections. Each payment immediately reduces the renter’s outstanding balance.")}
        </p>
      </header>

      <div className="mx-auto grid max-w-7xl gap-4 sm:grid-cols-2">
        <SummaryCard label={t("Total collected")} value={<Currency value={totalCollected} />} />
        <SummaryCard label={t("Payments recorded")} value={ledger.length.toLocaleString(language === "ta" ? "ta-IN" : "en-IN")} />
      </div>

      <section className="mx-auto mt-8 max-w-7xl" aria-labelledby="outstanding-rentals-heading">
        <div className="mb-4">
          <p className="catalogue-eyebrow">{t("COLLECTION REGISTER")}</p>
          <h2 id="outstanding-rentals-heading" className="mt-2 text-2xl font-bold text-slate-900">{t("Renters with balance due")}</h2>
          <p className="mt-1 text-sm text-slate-600">{t("Enter the amount received and choose how it was paid in that renter’s row.")}</p>
        </div>

        {error && <ErrorState error={error} onRetry={loadAccounts} />}
        {formError && <p className="mb-3 text-sm font-medium text-red-700" role="alert">{formError}</p>}
        {successMessage && <p className="mb-3 text-sm font-medium text-blue-800" role="status">{successMessage}</p>}
        {isLoading ? (
          <p className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">{t("Loading renter balances…")}</p>
        ) : outstandingAccounts.length === 0 ? (
          <p className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">{t("No renters have an outstanding balance.")}</p>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
            <table className="min-w-[1120px] w-full border-collapse text-left text-sm">
              <thead className="bg-blue-50 text-xs uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-4 py-3">{t("Cart / renter")}</th>
                  <th className="px-4 py-3">{t("Renter phone")}</th>
                  <th className="px-4 py-3">{t("Renter address")}</th>
                  <th className="px-4 py-3">{t("Rent due")}</th>
                  <th className="px-4 py-3">{t("Amount received")}</th>
                  <th className="px-4 py-3">{t("Payment mode")}</th>
                  <th className="px-4 py-3">{t("Action")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {outstandingAccounts.map((account) => (
                  <CollectionRow
                    key={account._id}
                    account={account}
                    isSaving={savingRentalId === account._id}
                    onSubmit={handleSubmit}
                    t={t}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="mx-auto mt-10 max-w-7xl" aria-labelledby="collection-ledger-heading">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="catalogue-eyebrow">{t("OWNER COLLECTION LEDGER")}</p>
            <h2 id="collection-ledger-heading" className="mt-2 text-2xl font-bold text-slate-900">{t("Payment history")}</h2>
          </div>
          <button className="min-h-10 rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-white" type="button" onClick={loadAccounts}>
            {t("Refresh")}
          </button>
        </div>

        {isLoading ? (
          <p className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">{t("Loading payments…")}</p>
        ) : ledger.length === 0 ? (
          <p className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">{t("No payments recorded yet.")}</p>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
            <table className="min-w-[700px] w-full border-collapse text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">{t("Date / renter")}</th>
                  <th className="px-4 py-3">{t("Cart number")}</th>
                  <th className="px-4 py-3">{t("Amount")}</th>
                  <th className="px-4 py-3">{t("Mode")}</th>
                  <th className="px-4 py-3">{t("Balance remaining")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ledger.map((payment) => (
                  <tr key={payment._id} className="align-top">
                    <td className="px-4 py-4">
                      <span className="block text-slate-900">{formatIstDate(new Date(payment.paidAt), language)}</span>
                      <span className="text-xs text-slate-500">{payment.account.renterName} · {payment.account.renterPhone}</span>
                    </td>
                    <td className="px-4 py-4 text-slate-700">{payment.account.cartNumber}</td>
                    <td className="px-4 py-4 font-bold text-blue-800"><Currency value={payment.amount} /></td>
                    <td className="px-4 py-4 capitalize text-slate-700">{t(payment.mode === "cash" ? "Cash" : "Online")}</td>
                    <td className="px-4 py-4 text-slate-700"><Currency value={payment.balanceAfter} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </section>
  );
}

function CollectionRow({ account, isSaving, onSubmit, t }) {
  const formId = `payment-${account._id}`;

  return (
    <tr className="align-top">
      <td className="px-4 py-4">
        <strong className="block text-slate-900">{account.cartNumber}</strong>
        <span className="text-slate-600">{account.renterName}</span>
        <span className="mt-1 block text-xs text-slate-500"><Currency value={account.dailyRate} /> / {t("day")}</span>
      </td>
      <td className="px-4 py-4 whitespace-nowrap text-slate-700">{account.renterPhone}</td>
      <td className="max-w-64 whitespace-normal px-4 py-4 text-slate-600">{account.renterAddress}</td>
      <td className="px-4 py-4 whitespace-nowrap">
        <strong className="text-blue-800"><Currency value={account.outstanding} /></strong>
        <span className="mt-1 block text-xs text-slate-500">{t("of ")}<Currency value={account.totalRent} />{t(" total")}</span>
      </td>
      <td className="px-4 py-3">
        <label className="text-xs font-semibold text-slate-600">
          {t("Amount (₹)")}
          <input
            className="mt-1 min-h-11 w-36 rounded-lg border border-slate-300 px-3 text-sm font-normal outline-none transition focus:border-blue-700 focus:ring-2 focus:ring-blue-100"
            form={formId}
            name="amount"
            type="number"
            min="1"
            max={account.outstanding}
            step="1"
            inputMode="numeric"
            required
            disabled={isSaving}
            aria-label={t("Amount received from {name}", { name: account.renterName })}
          />
        </label>
      </td>
      <td className="px-4 py-3">
        <label className="text-xs font-semibold text-slate-600">
          {t("Payment mode")}
          <select
            className="mt-1 min-h-11 w-40 rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal outline-none transition focus:border-blue-700 focus:ring-2 focus:ring-blue-100"
            form={formId}
            name="mode"
            defaultValue="cash"
            disabled={isSaving}
            aria-label={t("Payment mode for {name}", { name: account.renterName })}
          >
            <option value="cash">{t("Cash (in person)")}</option>
            <option value="online">{t("Online")}</option>
          </select>
        </label>
      </td>
      <td className="px-4 py-3">
        <form id={formId} onSubmit={(event) => onSubmit(event, account)}>
          <button
            className="min-h-11 whitespace-nowrap rounded-lg bg-blue-800 px-4 text-sm font-bold text-white transition hover:bg-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:ring-offset-2 disabled:cursor-wait disabled:opacity-60"
            type="submit"
            disabled={isSaving}
          >
            {isSaving ? t("Saving...") : t("Submit")}
          </button>
        </form>
      </td>
    </tr>
  );
}

function SummaryCard({ label, value }) {
  return (
    <article className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
      <p className="text-sm font-medium text-slate-500">{label}</p>
      <p className="mt-2 text-2xl font-extrabold text-slate-900">{value}</p>
    </article>
  );
}
