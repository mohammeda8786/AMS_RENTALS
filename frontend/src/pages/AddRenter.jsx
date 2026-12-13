import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { createRentalAccount } from "../api/accounting.js";
import { cartModels } from "../data/cartModels.js";
import {
  loadCartOverrides,
  loadCustomCartModels,
} from "../data/customCartModels.js";
import { useLanguage } from "../i18n/LanguageContext.jsx";

function getIstInputValue(date = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(date).map(({ type, value }) => [type, value])
  );
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

function toIstIso(value) {
  const date = new Date(`${value}:00+05:30`);
  if (Number.isNaN(date.getTime())) throw new Error(t("Enter a valid pickup date and time."));
  return date.toISOString();
}

function exactDailyRate(value) {
  const match = /^₹\s*([\d,]+(?:\.\d{1,2})?)\/day$/.exec(value);
  if (!match) return null;
  const rate = Number(match[1].replace(/,/g, ""));
  return Number.isFinite(rate) && rate > 0 ? rate : null;
}

function loadCatalogueChoices() {
  const custom = loadCustomCartModels();
  const overrides = loadCartOverrides();
  const models = [...cartModels, ...custom.models].map((model) => ({
    ...model,
    ...(overrides.overrides[model.id] || {}),
  }));
  return {
    models,
    error: custom.error || overrides.error,
  };
}

function getErrorMessage(error) {
  return error.response?.data?.message || error.message || "Could not complete the request.";
}

export default function AddRenter() {
  const { language, t } = useLanguage();
  const [catalogue] = useState(loadCatalogueChoices);
  const [selectedModelId, setSelectedModelId] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const availableCartModels = useMemo(
    () => catalogue.models.map((model) => ({ ...model, rate: exactDailyRate(model.dailyRental) })),
    [catalogue.models]
  );
  const selectedCartModel = availableCartModels.find((model) => model.id === selectedModelId);
  const exactModelCount = availableCartModels.filter((model) => model.rate).length;

  async function handleCreateRental(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const selectedModel = availableCartModels.find((model) => model.id === formData.get("cartModel"));
    if (!selectedModel?.rate) {
      setFormError(t("Select a cart model with one exact daily rent. Update its price in Cart Catalogue first."));
      return;
    }

    setFormError("");
    setSuccessMessage("");
    setIsSaving(true);
    try {
      await createRentalAccount({
        cartNumber: String(formData.get("cartNumber") || ""),
        renterName: String(formData.get("renterName") || ""),
        renterPhone: String(formData.get("renterPhone") || ""),
        renterAddress: String(formData.get("renterAddress") || ""),
        aadhaarNumber: String(formData.get("aadhaarNumber") || ""),
        cartType: selectedModel.name,
        dailyRate: selectedModel.rate,
        startDate: toIstIso(String(formData.get("startDate") || "")),
      });
      setSelectedModelId("");
      form.reset();
      setSuccessMessage(t("Renter added. The rental is now listed in Main Accounts."));
    } catch (requestError) {
      setFormError(t(getErrorMessage(requestError)));
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <section className="catalogue-page min-h-screen px-5 pb-16 sm:px-8" lang={language}>
      <header className="mx-auto max-w-7xl pb-8 pt-8 sm:pb-10 sm:pt-12">
        <p className="catalogue-eyebrow">{t("OWNER WORKSPACE")}</p>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">{t("Add Renter")}</h1>
        <p className="mt-4 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
          {t("Enter renter and rental details. Rent starts on the pickup date at or before 10:00 a.m. IST, or the next day for later pickups.")}
        </p>
      </header>

      <section className="mx-auto max-w-7xl rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-7" aria-labelledby="create-rental-heading">
        <h2 id="create-rental-heading" className="text-xl font-bold text-slate-900">{t("Rental details")}</h2>

        {catalogue.error && <p className="mt-4 text-sm font-medium text-red-700" role="alert">{catalogue.error}</p>}
        {exactModelCount === 0 && !catalogue.error && (
          <p className="mt-4 text-sm font-medium text-amber-800" role="status">
            {t("Set an exact daily price for a cart model in Cart Catalogue before creating a rental.")}
          </p>
        )}

        <form className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3" onSubmit={handleCreateRental}>
          <label className="text-sm font-semibold text-slate-700">
            {t("Cart number")}
            <input
              className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 px-3 font-normal outline-none transition focus:border-blue-700 focus:ring-2 focus:ring-blue-100"
              name="cartNumber"
              type="text"
              maxLength={40}
              placeholder={t("e.g. CART-01")}
              required
            />
          </label>
          <label className="text-sm font-semibold text-slate-700">
            {t("Renter name")}
            <input
              className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 px-3 font-normal outline-none transition focus:border-blue-700 focus:ring-2 focus:ring-blue-100"
              name="renterName"
              type="text"
              maxLength={100}
              required
            />
          </label>
          <label className="text-sm font-semibold text-slate-700">
            {t("Renter phone")}
            <input
              className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 px-3 font-normal outline-none transition focus:border-blue-700 focus:ring-2 focus:ring-blue-100"
              name="renterPhone"
              type="tel"
              inputMode="tel"
              maxLength={20}
              required
            />
          </label>
          <label className="text-sm font-semibold text-slate-700">
            {t("Renter Aadhaar number")}
            <input
              className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 px-3 font-normal outline-none transition focus:border-blue-700 focus:ring-2 focus:ring-blue-100"
              name="aadhaarNumber"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              maxLength={14}
              placeholder="12 digits"
              required
            />
            <span className="mt-1 block text-xs font-normal text-slate-500">{t("Encrypted in the database; masked in Main Accounts.")}</span>
          </label>
          <label className="text-sm font-semibold text-slate-700">
            {t("Rented cart type")}
            <select
              className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3 font-normal outline-none transition focus:border-blue-700 focus:ring-2 focus:ring-blue-100"
              name="cartModel"
              value={selectedModelId}
              onChange={(event) => setSelectedModelId(event.target.value)}
              required
              disabled={Boolean(catalogue.error) || exactModelCount === 0}
            >
              <option value="" disabled>{t("Choose a cart type")}</option>
              {availableCartModels.map((model) => (
                <option key={model.id} value={model.id} disabled={!model.rate}>
                  {t(model.name)} — {model.rate ? model.dailyRental.replace(/\/day$/i, `/${t("day")}`) : t("set an exact price first")}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-semibold text-slate-700">
            Daily rent
            <input
              className="mt-2 min-h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-normal text-slate-600"
              type="text"
              value={selectedCartModel?.dailyRental ?? ""}
              readOnly
              aria-label={t("Daily rent from catalogue")}
            />
          </label>
          <label className="text-sm font-semibold text-slate-700">
            {t("Pickup date and time (IST)")}
            <input
              className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 px-3 font-normal outline-none transition focus:border-blue-700 focus:ring-2 focus:ring-blue-100"
              name="startDate"
              type="datetime-local"
              defaultValue={getIstInputValue()}
              required
            />
          </label>
          <label className="text-sm font-semibold text-slate-700 sm:col-span-2 xl:col-span-3">
            {t("Renter address")}
            <textarea
              className="mt-2 min-h-24 w-full rounded-xl border border-slate-300 px-3 py-3 font-normal outline-none transition focus:border-blue-700 focus:ring-2 focus:ring-blue-100"
              name="renterAddress"
              maxLength={300}
              required
            />
          </label>
          <div className="flex flex-col items-start gap-3 sm:col-span-2 xl:col-span-3">
            {formError && <p className="text-sm font-medium text-red-700" role="alert">{formError}</p>}
            {successMessage && (
              <p className="text-sm font-medium text-blue-800" role="status">
                {successMessage} <Link className="underline underline-offset-2" to="/accounts">{t("View Main Accounts")}</Link>
              </p>
            )}
            <button
              className="min-h-12 rounded-xl bg-blue-800 px-6 font-bold text-white transition hover:bg-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
              type="submit"
              disabled={isSaving || Boolean(catalogue.error) || exactModelCount === 0}
            >
              {isSaving ? t("Creating rental...") : t("Add renter")}
            </button>
          </div>
        </form>
      </section>
    </section>
  );
}
