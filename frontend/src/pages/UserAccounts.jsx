import { Fragment, useCallback, useEffect, useState } from "react";
import {
  getUsers,
  issueCollectorCredential,
  updateUserMenuAccess,
  updateUserStatus,
} from "../api/users.js";
import { ErrorState } from "../components/UI.jsx";
import { useLanguage } from "../i18n/LanguageContext.jsx";

const ASSIGNABLE_MENUS = {
  collector: [
    { id: "rent-collector", label: "Rent Collector" },
    { id: "catalogue", label: "Cart Catalogue" },
  ],
  customer: [
    { id: "catalogue", label: "Cart Catalogue" },
  ],
};

const DEFAULT_MENU_ACCESS = {
  collector: ["rent-collector", "catalogue"],
  customer: ["catalogue"],
};

function getErrorMessage(error) {
  return error.response?.data?.message || error.message || "Could not complete the request.";
}

export default function UserAccounts() {
  const { language, t } = useLanguage();
  const [users, setUsers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [updatingUserId, setUpdatingUserId] = useState("");
  const [editingMenusFor, setEditingMenusFor] = useState("");
  const [selectedMenus, setSelectedMenus] = useState([]);
  const [isSavingMenus, setIsSavingMenus] = useState(false);
  const [error, setError] = useState(null);
  const [formError, setFormError] = useState("");
  const [menuError, setMenuError] = useState("");
  const [notice, setNotice] = useState("");
  const [credential, setCredential] = useState(null);
  const [copyMessage, setCopyMessage] = useState("");

  const loadUsers = useCallback(async () => {
    try {
      setUsers(await getUsers());
      setError(null);
    } catch (requestError) {
      setError(requestError);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  async function handleInvite(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const values = {
      name: String(formData.get("name") || "").trim(),
      email: String(formData.get("email") || "").trim().toLowerCase(),
    };
    const phone = String(formData.get("phone") || "").trim();
    if (phone) values.phone = phone;

    setFormError("");
    setNotice("");
    setCredential(null);
    setIsCreating(true);
    try {
      const result = await issueCollectorCredential(values);
      setCredential(result);
      setNotice(t("Collector account is ready. Share the activation credential with them privately."));
      form.reset();
      await loadUsers();
    } catch (requestError) {
      setFormError(t(getErrorMessage(requestError)));
    } finally {
      setIsCreating(false);
    }
  }

  async function handleStatusChange(user) {
    const nextActive = !user.active;
    const action = nextActive ? "activate" : "deactivate";
    if (!window.confirm(t("{action} {name}'s account? Existing sessions will be revoked.", {
      action: t(action),
      name: user.name,
    }))) return;

    setError(null);
    setUpdatingUserId(user._id);
    try {
      await updateUserStatus(user._id, nextActive);
      setUsers((current) => current.map((item) => (
        item._id === user._id ? { ...item, active: nextActive } : item
      )));
      setNotice(t("{name}'s account was {status}.", {
        name: user.name,
        status: t(nextActive ? "activated" : "deactivated"),
      }));
    } catch (requestError) {
      setError(requestError);
    } finally {
      setUpdatingUserId("");
    }
  }

  function toggleMenuEditor(user) {
    if (editingMenusFor === user._id) {
      setEditingMenusFor("");
      setMenuError("");
      return;
    }
    setEditingMenusFor(user._id);
    setSelectedMenus(user.menuAccess ?? DEFAULT_MENU_ACCESS[user.role] ?? []);
    setMenuError("");
  }

  function toggleMenu(menuId, checked) {
    setSelectedMenus((current) => checked
      ? [...new Set([...current, menuId])]
      : current.filter((menu) => menu !== menuId));
  }

  async function saveMenuAccess(user) {
    setMenuError("");
    setIsSavingMenus(true);
    try {
      const updatedUser = await updateUserMenuAccess(user._id, selectedMenus);
      setUsers((current) => current.map((item) => (
        item._id === user._id ? { ...item, ...updatedUser } : item
      )));
      setNotice(t("{name}'s menu access was updated. Their current session was revoked.", { name: user.name }));
      setEditingMenusFor("");
    } catch (requestError) {
      setMenuError(t(getErrorMessage(requestError)));
    } finally {
      setIsSavingMenus(false);
    }
  }

  async function copyCredential() {
    try {
      await navigator.clipboard.writeText(credential.credential);
      setCopyMessage("Copied. Share it privately; it can only be used once.");
    } catch (copyError) {
      setCopyMessage("Copy was unavailable. Select and copy the credential manually.");
    }
  }

  return (
    <section className="catalogue-page min-h-screen px-5 pb-16 sm:px-8" lang={language}>
      <header className="mx-auto max-w-7xl pb-8 pt-8 sm:pb-10 sm:pt-12">
        <p className="catalogue-eyebrow">{t("OWNER WORKSPACE")}</p>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">{t("User & Accounts")}</h1>
        <p className="mt-4 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
          {t("The owner has full access. Assign each account its allowed menus and invite collectors with a one-time activation credential.")}
        </p>
      </header>

      <div className="mx-auto grid max-w-7xl gap-5 xl:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
        <section className="rounded-3xl border border-blue-100 bg-white p-5 shadow-sm sm:p-7" aria-labelledby="invite-collector-heading">
          <p className="catalogue-eyebrow">{t("SECURE INVITATION")}</p>
          <h2 id="invite-collector-heading" className="mt-2 text-xl font-bold text-slate-900">{t("Add a collector")}</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            {t("Collectors set their own password on the registration page. Owner credentials are never issued from this form.")}
          </p>
          <form className="mt-6 grid gap-4" onSubmit={handleInvite}>
            <label className="text-sm font-semibold text-slate-700">
              {t("Collector name")}
              <input
                className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 px-3 font-normal outline-none transition focus:border-blue-700 focus:ring-2 focus:ring-blue-100"
                name="name"
                type="text"
                minLength={2}
                maxLength={100}
                autoComplete="name"
                required
              />
            </label>
            <label className="text-sm font-semibold text-slate-700">
              {t("Email address")}
              <input
                className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 px-3 font-normal outline-none transition focus:border-blue-700 focus:ring-2 focus:ring-blue-100"
                name="email"
                type="email"
                maxLength={254}
                autoComplete="email"
                required
              />
            </label>
            <label className="text-sm font-semibold text-slate-700">
              {t("Phone number")} <span className="font-normal text-slate-500">{t("(optional)")}</span>
              <input
                className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 px-3 font-normal outline-none transition focus:border-blue-700 focus:ring-2 focus:ring-blue-100"
                name="phone"
                type="tel"
                inputMode="tel"
                minLength={8}
                maxLength={25}
                autoComplete="tel"
              />
            </label>
            {formError && <p className="text-sm font-medium text-red-700" role="alert">{formError}</p>}
            <button
              className="min-h-12 rounded-xl bg-blue-800 px-5 font-bold text-white transition hover:bg-blue-900 disabled:cursor-wait disabled:opacity-60"
              type="submit"
              disabled={isCreating}
            >
              {isCreating ? t("Creating invitation...") : t("Create collector invitation")}
            </button>
          </form>

          {credential && (
            <div className="mt-5 rounded-2xl border border-blue-200 bg-blue-50 p-4" role="status">
              <p className="text-sm font-bold text-blue-950">{t("One-time activation credential")}</p>
              <p className="mt-1 text-xs leading-5 text-blue-900">
                {t("Expires {date} and is shown only once. Give it to the collector privately.", {
                  date: new Date(credential.expiresAt).toLocaleString(language === "ta" ? "ta-IN" : "en-IN"),
                })}
              </p>
              <code className="mt-3 block break-all rounded-lg bg-white p-3 text-xs text-slate-800">{credential.credential}</code>
              <button
                className="mt-3 min-h-10 rounded-lg border border-blue-300 bg-white px-4 text-sm font-bold text-blue-800 hover:bg-blue-100"
                type="button"
                onClick={copyCredential}
              >
                {t("Copy credential")}
              </button>
              {copyMessage && <p className="mt-2 text-xs text-blue-900">{t(copyMessage)}</p>}
            </div>
          )}
        </section>

        <section className="min-w-0" aria-labelledby="account-list-heading">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="catalogue-eyebrow">{t("ROLE-BASED ACCESS")}</p>
              <h2 id="account-list-heading" className="mt-2 text-2xl font-bold text-slate-900">{t("Business accounts")}</h2>
            </div>
            <button
              className="min-h-10 rounded-xl border border-blue-200 bg-white px-4 text-sm font-semibold text-blue-800 hover:bg-blue-50"
              type="button"
              onClick={loadUsers}
            >
              {t("Refresh")}
            </button>
          </div>

          {notice && <p className="mb-3 text-sm font-medium text-blue-800" role="status">{notice}</p>}
          {error && <ErrorState error={error} onRetry={loadUsers} />}
          {isLoading ? (
            <p className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">{t("Loading business accounts…")}</p>
          ) : users.length === 0 ? (
            <p className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">{t("No accounts have been created for this business yet.")}</p>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
              <table className="min-w-[700px] w-full border-collapse text-left text-sm">
                <thead className="bg-blue-50 text-xs uppercase tracking-wide text-slate-600">
                    <tr>
                      <th className="px-4 py-3">{t("Name / contact")}</th>
                      <th className="px-4 py-3">{t("Role")}</th>
                      <th className="px-4 py-3">{t("Status")}</th>
                      <th className="px-4 py-3">{t("Account control")}</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((user) => (
                      <Fragment key={user._id}>
                        <tr>
                          <td className="px-4 py-4">
                            <strong className="block text-slate-900">{user.name}</strong>
                            <span className="block text-slate-600">{user.email || t("No email yet")}</span>
                            {user.phone && <span className="mt-1 block text-xs text-slate-500">{user.phone}</span>}
                          </td>
                          <td className="px-4 py-4">
                            <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold capitalize text-blue-800">{t(user.role)}</span>
                          </td>
                          <td className="px-4 py-4">
                            <span className={`rounded-full px-3 py-1 text-xs font-bold ${user.active ? "bg-blue-50 text-blue-800" : "bg-slate-100 text-slate-600"}`}>
                              {user.active ? user.hasPassword ? t("Active") : t("Awaiting activation") : t("Disabled")}
                            </span>
                          </td>
                          <td className="px-4 py-4">
                            {user.role === "owner" ? (
                              <span className="text-xs font-semibold text-slate-500">{t("Owner account")}</span>
                            ) : (
                              <div className="flex flex-wrap gap-2">
                                <button
                                  className="min-h-9 rounded-lg border border-blue-200 px-3 text-xs font-bold text-blue-800 hover:bg-blue-50"
                                  type="button"
                                  aria-expanded={editingMenusFor === user._id}
                                  onClick={() => toggleMenuEditor(user)}
                                >
                                  {editingMenusFor === user._id ? t("Close menu assignment") : t("Assign menus")}
                                </button>
                                <button
                                  className="min-h-9 rounded-lg border border-blue-200 px-3 text-xs font-bold text-blue-800 hover:bg-blue-50 disabled:cursor-wait disabled:opacity-60"
                                  type="button"
                                  disabled={updatingUserId === user._id}
                                  onClick={() => handleStatusChange(user)}
                                >
                                  {updatingUserId === user._id ? t("Updating...") : user.active ? t("Disable") : t("Enable")}
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                        {editingMenusFor === user._id && (
                          <tr>
                            <td className="bg-blue-50/60 px-4 py-4" colSpan={4}>
                              <fieldset disabled={isSavingMenus} className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
                                <legend className="mb-3 text-sm font-bold text-slate-900">
                                  {t("Menus for {name}", { name: user.name })}
                                </legend>
                                <div className="flex flex-wrap gap-x-6 gap-y-3">
                                  {(ASSIGNABLE_MENUS[user.role] || []).map((menu) => (
                                    <label key={menu.id} className="inline-flex items-center gap-2 text-sm font-medium text-slate-700">
                                      <input
                                        type="checkbox"
                                        checked={selectedMenus.includes(menu.id)}
                                        onChange={(event) => toggleMenu(menu.id, event.target.checked)}
                                      />
                                      {t(menu.label)}
                                    </label>
                                  ))}
                                </div>
                                <div className="flex gap-2">
                                  <button
                                    className="min-h-10 rounded-lg bg-blue-800 px-4 text-sm font-bold text-white hover:bg-blue-900 disabled:opacity-60"
                                    type="button"
                                    disabled={isSavingMenus}
                                    onClick={() => saveMenuAccess(user)}
                                  >
                                    {isSavingMenus ? t("Saving...") : t("Save menus")}
                                  </button>
                                  <button
                                    className="min-h-10 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                                    type="button"
                                    onClick={() => toggleMenuEditor(user)}
                                  >
                                    {t("Cancel")}
                                  </button>
                                </div>
                                {menuError && <p className="text-sm font-medium text-red-700 sm:col-span-2" role="alert">{menuError}</p>}
                              </fieldset>
                              <p className="mt-3 text-xs text-slate-600">
                                {t("User & Accounts stays owner-only. Saving revokes this account’s current sessions.")}
                              </p>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </section>
  );
}
