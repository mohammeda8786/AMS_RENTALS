import { useLanguage } from "../i18n/LanguageContext.jsx";

export default function CartCard({ cart, onEdit, editDisabled = false }) {
  const { t } = useLanguage();
  const displayName = t(cart.name);
  const displayRental = t(cart.dailyRental).replace(/\/day$/i, `/${t("day")}`);
  const displayAdvance = t(cart.advanceAmount);
  return (
    <article className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm transition-shadow hover:shadow-lg">
      <div className="catalogue-photo-frame">
        <img
          className={`catalogue-photo${cart.isActualPhoto ? " catalogue-photo-actual" : ""}`}
          src={cart.image}
          alt={`${displayName} cart`}
          loading="lazy"
          decoding="async"
        />
      </div>
      <div className="p-5 sm:p-6">
        <h2 className="min-h-12 text-lg font-bold leading-6 text-slate-900">{displayName}</h2>
        <dl className="mt-5 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4">
          <div>
            <dt className="text-xs font-medium text-slate-500">{t("Daily rental")}</dt>
            <dd className="mt-1 text-base font-bold text-blue-800">{displayRental}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-500">{t("Advance")}</dt>
            <dd className="mt-1 text-sm font-semibold text-slate-700">{displayAdvance}</dd>
          </div>
        </dl>
        {onEdit && (
          <button
            className="mt-5 min-h-11 w-full rounded-xl border border-blue-800 px-4 font-bold text-blue-800 transition hover:bg-blue-50 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
            type="button"
            onClick={() => onEdit(cart)}
            disabled={editDisabled}
            aria-label={t("Edit {name}", { name: displayName })}
          >
            {t("Edit")}
          </button>
        )}
      </div>
    </article>
  );
}
