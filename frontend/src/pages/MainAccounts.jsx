import { useCallback, useEffect, useState } from "react";
import { getRentalAccounts, returnRentalAccount } from "../api/accounting.js";
import { Currency, ErrorState } from "../components/UI.jsx";
import { useLanguage } from "../i18n/LanguageContext.jsx";

export default function MainAccounts() {
  const { language, t } = useLanguage();
  const [accounts, setAccounts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadAccounts = useCallback(async () => {
    try {
      const data = await getRentalAccounts({ includeSensitive: true });
      setAccounts(data);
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

  const activeCount = accounts.filter((account) => account.status === "active").length;
  const totalOutstanding = accounts.reduce((sum, account) => sum + account.outstanding, 0);
  const totalCollected = accounts.reduce((sum, account) => sum + account.paidTotal, 0);
  async function handleReturn(account) {
    if (!window.confirm(t("Mark cart {cartNumber} as returned? Rent will stop accruing.", {
      cartNumber: account.cartNumber,
    }))) return;
    setError(null);
    try {
      await returnRentalAccount(account._id);
      await loadAccounts();
    } catch (requestError) {
      setError(requestError);
    }
  }

  return (
    <section className="catalogue-page min-h-screen px-5 pb-16 sm:px-8" lang={language}>
      <header className="mx-auto max-w-7xl pb-8 pt-8 sm:pb-10 sm:pt-12">
        <p className="catalogue-eyebrow">{t("OWNER WORKSPACE")}</p>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">{t("Main Accounts")}</h1>
        <p className="mt-4 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
          {t("Review each renter’s accrued rent, payments, and outstanding balance.")}
        </p>
      </header>

      <div className="mx-auto grid max-w-7xl gap-4 sm:grid-cols-3">
        <SummaryCard label={t("Active rentals")} value={activeCount.toLocaleString(language === "ta" ? "ta-IN" : "en-IN")} />
        <SummaryCard label={t("Total collected")} value={<Currency value={totalCollected} />} />
        <SummaryCard label={t("Outstanding rent")} value={<Currency value={totalOutstanding} />} />
      </div>

      <section className="mx-auto mt-10 max-w-7xl" aria-labelledby="rental-accounts-heading">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="catalogue-eyebrow">{t("RENTAL REGISTER")}</p>
            <h2 id="rental-accounts-heading" className="mt-2 text-2xl font-bold text-slate-900">{t("Renter accounts")}</h2>
          </div>
          <button className="min-h-10 rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-white" type="button" onClick={loadAccounts}>
            {t("Refresh")}
          </button>
        </div>

        {error && <ErrorState error={error} onRetry={loadAccounts} />}
        {isLoading ? (
          <p className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">{t("Loading rental accounts…")}</p>
        ) : accounts.length === 0 ? (
          <p className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">{t("No rental accounts yet.")}</p>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
            <table className="min-w-[1250px] w-full border-collapse text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">{t("Cart / renter")}</th>
                  <th className="px-4 py-3">{t("Aadhaar")}</th>
                  <th className="px-4 py-3">{t("Contact / address")}</th>
                  <th className="px-4 py-3">{t("Cart type / rent per day")}</th>
                  <th className="px-4 py-3">{t("Days / total rent")}</th>
                  <th className="px-4 py-3">{t("Paid / balance")}</th>
                  <th className="px-4 py-3">{t("Status / action")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {accounts.map((account) => (
                  <tr key={account._id} className="align-top">
                    <td className="px-4 py-4">
                      <strong className="block text-slate-900">{account.cartNumber}</strong>
                      <span className="text-slate-600">{account.renterName}</span>
                    </td>
                    <td className="px-4 py-4">
                      <AadhaarCell value={account.aadhaarNumber} renterName={account.renterName} />
                    </td>
                    <td className="max-w-56 px-4 py-4">
                      <span className="block text-slate-800">{account.renterPhone}</span>
                      <span className="mt-1 block whitespace-normal text-xs text-slate-500">{account.renterAddress}</span>
                    </td>
                    <td className="px-4 py-4">
                      <span className="block text-slate-800">{t(account.cartType)}</span>
                      <span className="text-xs text-slate-500"><Currency value={account.dailyRate} /> / {t("day")}</span>
                    </td>
                    <td className="px-4 py-4">
                      <span className="block text-slate-800">{account.daysAccrued.toLocaleString(language === "ta" ? "ta-IN" : "en-IN")} {t("days")}</span>
                      <span className="text-xs text-slate-500"><Currency value={account.totalRent} /></span>
                    </td>
                    <td className="px-4 py-4">
                      <span className="block text-slate-800"><Currency value={account.paidTotal} />{t(" paid")}</span>
                      <strong className="text-blue-800"><Currency value={account.outstanding} />{t(" due")}</strong>
                    </td>
                    <td className="px-4 py-4">
                      <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${account.status === "active" ? "bg-blue-50 text-blue-800" : "bg-slate-100 text-slate-600"}`}>
                        {account.status === "active" ? t("Active") : t("Returned")}
                      </span>
                      {account.status === "active" && (
                        <button
                          className="mt-2 block text-xs font-bold text-blue-800 underline underline-offset-2"
                          type="button"
                          onClick={() => handleReturn(account)}
                        >
                          {t("Mark returned")}
                        </button>
                      )}
                      {account.returnedAt && (
                        <span className="mt-2 block text-xs text-slate-500">
                          {new Intl.DateTimeFormat(language === "ta" ? "ta-IN" : "en-IN", {
                            timeZone: "Asia/Kolkata",
                            dateStyle: "medium",
                            timeStyle: "short",
                          }).format(new Date(account.returnedAt))}
                        </span>
                      )}
                    </td>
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

function SummaryCard({ label, value }) {
  return (
    <article className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
      <p className="text-sm font-medium text-slate-500">{label}</p>
      <p className="mt-2 text-2xl font-extrabold text-slate-900">{value}</p>
    </article>
  );
}

function AadhaarCell({ value, renterName }) {
  const { t } = useLanguage();
  const [isRevealed, setIsRevealed] = useState(false);
  if (!value) return <span className="text-slate-500">{t("Not recorded")}</span>;

  const formatted = value.replace(/(\d{4})(?=\d)/g, "$1 ");
  const masked = `XXXX XXXX ${value.slice(-4)}`;
  return (
    <div className="flex flex-col items-start gap-1">
      <span className="whitespace-nowrap font-mono text-slate-800">{isRevealed ? formatted : masked}</span>
      <button
        className="text-xs font-semibold text-blue-800 underline underline-offset-2"
        type="button"
        onClick={() => setIsRevealed((revealed) => !revealed)}
        aria-label={t(isRevealed ? "Hide Aadhaar for {name}" : "Show Aadhaar for {name}", { name: renterName })}
      >
        {isRevealed ? t("Hide") : t("Show")}
      </button>
    </div>
  );
}
