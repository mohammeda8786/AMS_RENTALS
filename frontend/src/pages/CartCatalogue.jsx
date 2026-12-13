import { useState } from "react";
import CartEditor from "../components/CartEditor.jsx";
import CartCard from "../components/CartCard.jsx";
import { cartModels } from "../data/cartModels.js";
import {
  loadCartOverrides,
  loadCustomCartModels,
  saveCartOverrides,
  saveCustomCartModels,
} from "../data/customCartModels.js";
import { useLanguage } from "../i18n/LanguageContext.jsx";

export default function CartCatalogue({ readOnly = false }) {
  const { language, t } = useLanguage();
  const [savedCatalogue, setSavedCatalogue] = useState(loadCustomCartModels);
  const [savedOverrides, setSavedOverrides] = useState(loadCartOverrides);
  const [editingCartId, setEditingCartId] = useState("");
  const [saveError, setSaveError] = useState("");
  const baseModels = [...cartModels, ...savedCatalogue.models];
  const allModels = baseModels.map((cart) => ({
    ...cart,
    ...(savedOverrides.overrides[cart.id] || {}),
  }));
  const editingCart = allModels.find((cart) => cart.id === editingCartId);

  function handleSave(updatedCart) {
    const customIndex = savedCatalogue.models.findIndex((cart) => cart.id === updatedCart.id);

    try {
      if (customIndex !== -1) {
        const models = [...savedCatalogue.models];
        models[customIndex] = updatedCart;
        saveCustomCartModels(models);
        setSavedCatalogue({ models, error: "" });
      } else {
        const baseCart = cartModels.find((cart) => cart.id === updatedCart.id);
        const fields = ["name", "image", "isActualPhoto", "dailyRental", "advanceAmount"];
        const changes = Object.fromEntries(fields
          .filter((field) => updatedCart[field] !== baseCart[field])
          .map((field) => [field, updatedCart[field]]));
        const overrides = { ...savedOverrides.overrides };

        if (Object.keys(changes).length > 0) {
          overrides[updatedCart.id] = changes;
        } else {
          delete overrides[updatedCart.id];
        }

        saveCartOverrides(overrides);
        setSavedOverrides({ overrides, error: "" });
      }

      setEditingCartId("");
      setSaveError("");
    } catch {
      setSaveError(t("Could not save these changes in the browser. Try a smaller photo or free some browser storage."));
    }
  }

  return (
    <section className="catalogue-page min-h-screen px-5 pb-16 sm:px-8" lang={language}>
      <header className="mx-auto max-w-7xl pb-8 pt-8 sm:pb-10 sm:pt-12">
        <p className="catalogue-eyebrow">{t("OUR CART CATALOGUE")}</p>
        <h1 className="mt-3 max-w-3xl text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
          {t("Thallu Vandi rental catalogue")}
        </h1>
        <p className="mt-4 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
          {t("Browse our cart models and daily rental prices.")}
        </p>
      </header>

      {editingCart && (
        <CartEditor
          key={editingCart.id}
          cart={editingCart}
          onSave={handleSave}
          onCancel={() => {
            setEditingCartId("");
            setSaveError("");
          }}
          saveError={saveError}
        />
      )}

      {savedCatalogue.error && (
        <p className="mx-auto mb-6 max-w-7xl text-sm font-medium text-red-700" role="alert">
          {t(savedCatalogue.error)}
        </p>
      )}
      {savedOverrides.error && (
        <p className="mx-auto mb-6 max-w-7xl text-sm font-medium text-red-700" role="alert">
          {t(savedOverrides.error)}
        </p>
      )}

      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" aria-label={t("Available cart models")}>
        {allModels.map((cart) => {
          const isCustomCart = savedCatalogue.models.some((model) => model.id === cart.id);
          return (
            <CartCard
              key={cart.id}
              cart={cart}
              onEdit={readOnly ? undefined : (selectedCart) => {
                setSaveError("");
                setEditingCartId(selectedCart.id);
              }}
              editDisabled={isCustomCart ? Boolean(savedCatalogue.error) : Boolean(savedOverrides.error)}
            />
          );
        })}
      </div>
    </section>
  );
}
