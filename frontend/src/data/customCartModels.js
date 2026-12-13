const savedModelsKey = "vandirent.catalogue.custom-models.v1";
const cartOverridesKey = "vandirent.catalogue.cart-overrides.v1";
const validOverrideFields = ["name", "image", "isActualPhoto", "dailyRental", "advanceAmount"];

export const cartPlaceholderImage = "/images/cart-placeholder.svg";
export const maxCartPhotoSize = 2 * 1024 * 1024;

export function loadCustomCartModels() {
  try {
    const raw = window.localStorage.getItem(savedModelsKey);
    if (!raw) return { models: [], error: "" };

    const models = JSON.parse(raw);
    if (!Array.isArray(models) || models.some((model) => (
      !model
      || typeof model.id !== "string"
      || typeof model.name !== "string"
      || typeof model.image !== "string"
      || typeof model.dailyRental !== "string"
      || typeof model.advanceAmount !== "string"
    ))) {
      throw new Error("Saved catalogue data is invalid.");
    }

    return { models, error: "" };
  } catch {
    return {
      models: [],
      error: "Saved catalogue entries could not be loaded from this browser. Check its saved data before adding more carts.",
    };
  }
}

export function saveCustomCartModels(models) {
  window.localStorage.setItem(savedModelsKey, JSON.stringify(models));
}

export function loadCartOverrides() {
  try {
    const raw = window.localStorage.getItem(cartOverridesKey);
    if (!raw) return { overrides: {}, error: "" };

    const overrides = JSON.parse(raw);
    if (!overrides || typeof overrides !== "object" || Array.isArray(overrides)
      || Object.values(overrides).some((model) => (
        !model
        || typeof model !== "object"
        || Array.isArray(model)
        || Object.keys(model).some((field) => !validOverrideFields.includes(field))
        || Object.entries(model).some(([field, value]) => (
          field === "isActualPhoto" ? typeof value !== "boolean" : typeof value !== "string"
        ))
      ))) {
      throw new Error("Saved cart changes are invalid.");
    }

    return { overrides, error: "" };
  } catch {
    return {
      overrides: {},
      error: "Edited cart details could not be loaded from this browser.",
    };
  }
}

export function saveCartOverrides(overrides) {
  window.localStorage.setItem(cartOverridesKey, JSON.stringify(overrides));
}

export function readCartPhoto(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Could not read the selected photo."));
      }
    };
    reader.onerror = () => reject(new Error("Could not read the selected photo."));
    reader.readAsDataURL(file);
  });
}
