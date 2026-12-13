import { useState } from "react";
import {
  maxCartPhotoSize,
  readCartPhoto,
} from "../data/customCartModels.js";
import { useLanguage } from "../i18n/LanguageContext.jsx";

const currencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

function parseAmount(value) {
  const cleaned = value.trim().replace(/[₹,\s]/g, "");
  if (!cleaned) return null;

  const amount = Number(cleaned);
  return Number.isFinite(amount) && amount >= 0
    ? currencyFormatter.format(amount)
    : null;
}

function formatDailyRental(value) {
  if (/^to be confirmed$/i.test(value.trim()) || value.trim() === "உறுதிப்படுத்தப்படவில்லை") {
    return "To be confirmed";
  }

  const cleaned = value.trim().replace(/[₹,\s]/g, "").replace(/\/day$/i, "");
  const range = cleaned.match(/^(\d+(?:\.\d+)?)[-–](\d+(?:\.\d+)?)$/);
  if (range) {
    const lower = Number(range[1]);
    const upper = Number(range[2]);
    if (Number.isFinite(lower) && Number.isFinite(upper) && lower >= 0 && upper >= lower) {
      const upperAmount = currencyFormatter.format(upper).replace(/^₹\s*/, "");
      return `${currencyFormatter.format(lower)}–${upperAmount}/day`;
    }
    return null;
  }

  const amount = parseAmount(cleaned);
  return amount ? `${amount}/day` : null;
}

export default function CartEditor({ cart, onSave, onCancel, saveError }) {
  const { language, t } = useLanguage();
  const [name, setName] = useState(cart.name);
  const [dailyRental, setDailyRental] = useState(t(cart.dailyRental.replace(/\/day$/i, "")));
  const [advanceAmount, setAdvanceAmount] = useState(t(cart.advanceAmount));
  const [formError, setFormError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const cleanName = name.trim();
    const formattedRental = formatDailyRental(dailyRental);
    const formattedAdvance = /^to be confirmed$/i.test(advanceAmount.trim())
      || advanceAmount.trim() === "உறுதிப்படுத்தப்படவில்லை"
      ? "To be confirmed"
      : parseAmount(advanceAmount);
    const photo = formData.get("photo");

    setFormError("");
    if (!cleanName || !formattedRental || !formattedAdvance) {
      setFormError(t("Enter a cart name and valid rent and advance amounts."));
      return;
    }

    if (photo instanceof File && photo.size > maxCartPhotoSize) {
      setFormError(t("Choose a photo smaller than 2 MB."));
      return;
    }

    setIsSaving(true);
    let image = cart.image;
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

    onSave({
      ...cart,
      name: cleanName,
      image,
      isActualPhoto: image !== "/images/cart-placeholder.svg",
      dailyRental: formattedRental,
      advanceAmount: formattedAdvance,
    });
    setIsSaving(false);
  }

  return (
    <section className="mx-auto mb-8 max-w-4xl rounded-3xl border border-blue-200 bg-white p-5 shadow-sm sm:p-8" aria-labelledby="edit-cart-heading" lang={language}>
      <h2 id="edit-cart-heading" className="mb-6 text-xl font-bold text-slate-900">
        {t("Edit {name}", { name: t(cart.name) })}
      </h2>
      <form className="grid gap-5 sm:grid-cols-2" onSubmit={handleSubmit}>
        <label className="text-sm font-semibold text-slate-700">
          {t("Cart name")}
          <input
            className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 px-3 font-normal outline-none transition focus:border-blue-700 focus:ring-2 focus:ring-blue-100"
            type="text"
            maxLength={80}
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
          />
        </label>
        <label className="text-sm font-semibold text-slate-700">
          {t("Daily rent (₹ / day)")}
          <input
            className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 px-3 font-normal outline-none transition focus:border-blue-700 focus:ring-2 focus:ring-blue-100"
            type="text"
            inputMode="decimal"
            maxLength={40}
            placeholder={t("e.g. 50 or To be confirmed")}
            value={dailyRental}
            onChange={(event) => setDailyRental(event.target.value)}
            required
          />
        </label>
        <label className="text-sm font-semibold text-slate-700">
          {t("Advance (₹)")}
          <input
            className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 px-3 font-normal outline-none transition focus:border-blue-700 focus:ring-2 focus:ring-blue-100"
            type="text"
            inputMode="decimal"
            maxLength={40}
            placeholder={t("e.g. 1000 or To be confirmed")}
            value={advanceAmount}
            onChange={(event) => setAdvanceAmount(event.target.value)}
            required
          />
        </label>
        <label className="text-sm font-semibold text-slate-700">
          {t("Replace cart photo")} <span className="font-normal text-slate-500">{t("(optional)")}</span>
          <input
            className="mt-2 block min-h-12 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-normal file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:font-semibold file:text-blue-800"
            name="photo"
            type="file"
            accept="image/*"
          />
          <span className="mt-1 block text-xs font-normal text-slate-500">{t("Leave blank to keep the current photo.")}</span>
        </label>
        <div className="flex flex-col items-start gap-3 sm:col-span-2">
          {formError && <p className="text-sm font-medium text-red-700" role="alert">{formError}</p>}
          {saveError && <p className="text-sm font-medium text-red-700" role="alert">{t(saveError)}</p>}
          <div className="flex flex-wrap gap-3">
            <button
              className="min-h-12 rounded-xl bg-blue-800 px-6 font-bold text-white transition hover:bg-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:ring-offset-2 disabled:cursor-wait disabled:opacity-60"
              type="submit"
              disabled={isSaving}
            >
              {isSaving ? t("Saving changes...") : t("Save changes")}
            </button>
            <button
              className="min-h-12 rounded-xl border border-slate-300 px-6 font-bold text-slate-700 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:ring-offset-2"
              type="button"
              onClick={onCancel}
            >
              {t("Cancel")}
            </button>
          </div>
        </div>
      </form>
    </section>
  );
}
