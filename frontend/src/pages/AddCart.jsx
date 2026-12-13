import { useState } from "react";
import {
  cartPlaceholderImage,
  loadCustomCartModels,
  maxCartPhotoSize,
  readCartPhoto,
  saveCustomCartModels,
} from "../data/customCartModels.js";
import { useLanguage } from "../i18n/LanguageContext.jsx";

const currencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export default function AddCart() {
  const { language, t } = useLanguage();
  const [savedCatalogue, setSavedCatalogue] = useState(loadCustomCartModels);
  const [formError, setFormError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const name = String(formData.get("cartName") || "").trim();
    const dailyRental = String(formData.get("dailyRental") || "");
    const advanceAmount = String(formData.get("advanceAmount") || "");
    const photo = formData.get("photo");

    setFormError("");
    setSuccessMessage("");

    if (savedCatalogue.error) return;
    if (!name || dailyRental === "" || advanceAmount === "") {
      setFormError(t("Enter the cart name, daily rent, and advance amount."));
      return;
    }

    if (!Number.isFinite(Number(dailyRental)) || Number(dailyRental) < 0
      || !Number.isFinite(Number(advanceAmount)) || Number(advanceAmount) < 0) {
      setFormError(t("Rent and advance must be valid amounts of zero or more."));
      return;
    }

    if (photo instanceof File && photo.size > maxCartPhotoSize) {
      setFormError(t("Choose a photo smaller than 2 MB."));
      return;
    }

    setIsSaving(true);
    let image = cartPlaceholderImage;
    if (photo instanceof File && photo.size > 0) {
      if (!photo.type.startsWith("image/")) {
        setFormError(t("Choose an image file for the cart photo."));
        setIsSaving(false);
        return;
      }
      try {
        image = await readCartPhoto(photo);
      } catch {
        setFormError(t("Could not read the selected photo. Please try another image."));
        setIsSaving(false);
        return;
      }
    }

    const newModel = {
      id: crypto.randomUUID(),
      name,
      image,
      isActualPhoto: image !== cartPlaceholderImage,
      dailyRental: `${currencyFormatter.format(Number(dailyRental))}/day`,
      advanceAmount: currencyFormatter.format(Number(advanceAmount)),
    };
    const models = [...savedCatalogue.models, newModel];

    try {
      saveCustomCartModels(models);
      setSavedCatalogue({ models, error: "" });
      form.reset();
      setSuccessMessage(t("{name} was added to the catalogue.", { name }));
    } catch {
      setFormError(t("Could not save this cart in the browser. Try a smaller photo or free some browser storage."));
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <section className="catalogue-page min-h-screen px-5 pb-16 sm:px-8" lang={language}>
      <header className="mx-auto max-w-7xl pb-8 pt-8 sm:pb-10 sm:pt-12">
        <p className="catalogue-eyebrow">{t("CART CATALOGUE")}</p>
        <h1 className="mt-3 max-w-3xl text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
          {t("Add a cart")}
        </h1>
        <p className="mt-4 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
          {t("Enter its details to add a cart model to the catalogue. A photo is optional.")}
        </p>
      </header>

      <section className="mx-auto max-w-4xl rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-8" aria-labelledby="add-cart-heading">
        <h2 id="add-cart-heading" className="mb-6 text-xl font-bold text-slate-900">{t("Cart details")}</h2>
        <form className="grid gap-5 sm:grid-cols-2" onSubmit={handleSubmit}>
          <label className="text-sm font-semibold text-slate-700">
            {t("Cart name")}
            <input
              className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 px-3 font-normal outline-none transition focus:border-blue-700 focus:ring-2 focus:ring-blue-100"
              name="cartName"
              type="text"
              maxLength={80}
              placeholder={t("e.g. Door Vandi")}
              required
            />
          </label>
          <label className="text-sm font-semibold text-slate-700">
            {t("Daily rent (₹ / day)")}
            <input
              className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 px-3 font-normal outline-none transition focus:border-blue-700 focus:ring-2 focus:ring-blue-100"
              name="dailyRental"
              type="number"
              min="0"
              step="1"
              inputMode="numeric"
              placeholder={t("e.g. 50")}
              required
            />
          </label>
          <label className="text-sm font-semibold text-slate-700">
            {t("Advance (₹)")}
            <input
              className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 px-3 font-normal outline-none transition focus:border-blue-700 focus:ring-2 focus:ring-blue-100"
              name="advanceAmount"
              type="number"
              min="0"
              step="1"
              inputMode="numeric"
              placeholder={t("e.g. 1000")}
              required
            />
          </label>
          <label className="text-sm font-semibold text-slate-700">
            {t("Cart photo")} <span className="font-normal text-slate-500">{t("(optional)")}</span>
            <input
              className="mt-2 block min-h-12 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-normal file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:font-semibold file:text-blue-800"
              name="photo"
              type="file"
              accept="image/*"
            />
          </label>
          <div className="flex flex-col items-start gap-3 sm:col-span-2">
            {savedCatalogue.error && (
              <p className="text-sm font-medium text-red-700" role="alert">{t(savedCatalogue.error)}</p>
            )}
            {formError && <p className="text-sm font-medium text-red-700" role="alert">{formError}</p>}
            {successMessage && <p className="text-sm font-medium text-blue-800" role="status">{successMessage}</p>}
            <button
              className="min-h-12 rounded-xl bg-blue-800 px-6 font-bold text-white transition hover:bg-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:ring-offset-2 disabled:cursor-wait disabled:opacity-60"
              type="submit"
              disabled={isSaving || Boolean(savedCatalogue.error)}
            >
              {isSaving ? t("Adding cart...") : t("Add to catalogue")}
            </button>
            <p className="text-xs text-slate-500">{t("New entries are saved in this browser only.")}</p>
          </div>
        </form>
      </section>
    </section>
  );
}
