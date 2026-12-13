import { Navigate, NavLink, Route, Routes } from "react-router-dom";
import AddRenter from "./pages/AddRenter.jsx";
import AddCart from "./pages/AddCart.jsx";
import CartCatalogue from "./pages/CartCatalogue.jsx";
import MainAccounts from "./pages/MainAccounts.jsx";
import RentCollector from "./pages/RentCollector.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import UserAccounts from "./pages/UserAccounts.jsx";
import { useAuth } from "./auth/AuthContext.jsx";
import { LanguageToggle, useLanguage } from "./i18n/LanguageContext.jsx";

function LoadingSession() {
  const { t } = useLanguage();
  return (
    <div className="catalogue-welcome px-6 text-center">
      <p className="catalogue-eyebrow">AMS RENT</p>
      <p className="mt-3 text-sm text-slate-600">{t("Checking your secure session…")}</p>
    </div>
  );
}

function AccessRestricted({ user, signOut }) {
  const { t } = useLanguage();
  return (
    <main className="catalogue-welcome px-6 text-center">
      <div className="max-w-lg rounded-3xl border border-blue-100 bg-white p-8 shadow-xl shadow-blue-950/10">
        <p className="catalogue-eyebrow">AMS RENT</p>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900">{t("Owner access required")}</h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          {t("This workspace is available to the owner account. Signed in as {email}.", { email: user.email })}
        </p>
        <button
          className="mt-6 min-h-11 rounded-xl bg-blue-800 px-5 font-bold text-white transition hover:bg-blue-900"
          type="button"
          onClick={signOut}
        >
          {t("Sign out")}
        </button>
      </div>
    </main>
  );
}

const DEFAULT_MENU_ACCESS = {
  collector: ["rent-collector", "catalogue"],
  customer: ["catalogue"],
};

function NoMenusAssigned({ signOut }) {
  const { t } = useLanguage();
  return (
    <main className="catalogue-welcome px-6 text-center">
      <div className="max-w-lg rounded-3xl border border-blue-100 bg-white p-8 shadow-xl shadow-blue-950/10">
        <p className="catalogue-eyebrow">AMS RENT</p>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900">{t("No menus assigned")}</h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">{t("Contact the owner to request access to a workspace menu.")}</p>
        <button
          className="mt-6 min-h-11 rounded-xl bg-blue-800 px-5 font-bold text-white transition hover:bg-blue-900"
          type="button"
          onClick={signOut}
        >
          {t("Sign out")}
        </button>
      </div>
    </main>
  );
}

function LimitedWorkspace({ user, signOut }) {
  const { t } = useLanguage();
  const { role } = user;
  const menuAccess = Array.isArray(user.menuAccess) ? user.menuAccess : DEFAULT_MENU_ACCESS[role] || [];
  const canViewRentCollector = role === "collector" && menuAccess.includes("rent-collector");
  const canViewCatalogue = menuAccess.includes("catalogue");
  const home = canViewRentCollector ? "/rent-collector" : canViewCatalogue ? "/catalogue" : "/no-menu-access";

  return (
    <div className="min-h-screen md:flex">
      <aside className="app-sidebar flex w-full shrink-0 flex-col border-b border-slate-200 px-5 py-5 md:min-h-screen md:w-64 md:border-b-0 md:border-r md:px-6">
        <div className="flex items-center gap-3">
          <span className="catalogue-mark" aria-hidden="true">A</span>
          <div>
            <p className="app-brand-name">AMS <span>Rent</span></p>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-blue-700">
              {role === "collector" ? t("Collector workspace") : t("Customer workspace")}
            </p>
          </div>
        </div>
        <div className="mt-8 px-3"><LanguageToggle /></div>
        <p className="mt-4 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">{t("Menu")}</p>
        <nav className="mt-2 flex flex-wrap gap-2 md:flex-col" aria-label={t("Main navigation")}>
          {canViewRentCollector && (
            <NavLink
              to="/rent-collector"
              end
              className={({ isActive }) => `app-nav-link${isActive ? " app-nav-link-active" : ""}`}
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 5h16v14H4zM8 9h8m-8 4h3m-3 3h8m2-4 2 2 3-4" />
              </svg>
              <span>{t("Rent Collector")}</span>
            </NavLink>
          )}
          {canViewCatalogue && (
            <NavLink
              to="/catalogue"
              end
              className={({ isActive }) => `app-nav-link${isActive ? " app-nav-link-active" : ""}`}
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 7h18l-1.6 9H5L3 7Zm0 0L2 4H1m7 12a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm9 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z" />
              </svg>
              <span>{t("Cart Catalogue")}</span>
            </NavLink>
          )}
          <button className="app-nav-link w-full border-0 bg-transparent text-left" type="button" onClick={signOut}>
            <span>{t("Sign out")}</span>
          </button>
        </nav>
      </aside>
      <main className="min-w-0 flex-1">
        <Routes>
          <Route path="/" element={<Navigate to={home} replace />} />
          {canViewRentCollector && <Route path="/rent-collector" element={<RentCollector />} />}
          {canViewCatalogue && <Route path="/catalogue" element={<CartCatalogue readOnly />} />}
          <Route path="/no-menu-access" element={<NoMenusAssigned signOut={signOut} />} />
          <Route path="*" element={<Navigate to={home} replace />} />
        </Routes>
      </main>
    </div>
  );
}

export default function App() {
  const { user, ready, signOut } = useAuth();
  const { t } = useLanguage();

  if (!ready) return <LoadingSession />;
  if (!user) {
    return (
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<LoginPage />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }
  if (user.role === "collector" || user.role === "customer") {
    return <LimitedWorkspace user={user} signOut={signOut} />;
  }
  if (user.role !== "owner") return <AccessRestricted user={user} signOut={signOut} />;

  return (
    <div className="min-h-screen md:flex">
      <aside className="app-sidebar flex w-full shrink-0 flex-col border-b border-slate-200 px-5 py-5 md:min-h-screen md:w-64 md:border-b-0 md:border-r md:px-6">
        <div className="flex items-center gap-3">
          <span className="catalogue-mark" aria-hidden="true">A</span>
          <div>
            <p className="app-brand-name">AMS <span>Rent</span></p>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-blue-700">{t("Thallu Vandi Rentals")}</p>
          </div>
        </div>
        <div className="mt-8 px-3"><LanguageToggle /></div>
        <p className="mt-4 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">{t("Menu")}</p>
        <nav className="mt-2 flex flex-wrap gap-2 md:flex-col" aria-label={t("Main navigation")}>
          <NavLink
            to="/accounts"
            end
            className={({ isActive }) => `app-nav-link${isActive ? " app-nav-link-active" : ""}`}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 5h18v14H3zM7 9h4m-4 4h10m-10 3h7" />
            </svg>
            <span>{t("Main Accounts")}</span>
          </NavLink>
          <NavLink
            to="/renters/add"
            className={({ isActive }) => `app-nav-link${isActive ? " app-nav-link-active" : ""}`}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path strokeLinecap="round" strokeLinejoin="round" d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m6-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm8-1v6m-3-3h6" />
            </svg>
            <span>{t("Add Renter")}</span>
          </NavLink>
          <NavLink
            to="/rent-collector"
            end
            className={({ isActive }) => `app-nav-link${isActive ? " app-nav-link-active" : ""}`}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 5h16v14H4zM8 9h8m-8 4h3m-3 3h8m2-4 2 2 3-4" />
            </svg>
            <span>{t("Rent Collector")}</span>
          </NavLink>
          <NavLink
            to="/user-accounts"
            className={({ isActive }) => `app-nav-link${isActive ? " app-nav-link-active" : ""}`}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path strokeLinecap="round" strokeLinejoin="round" d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m6-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm8 0h4m-2-2v4" />
            </svg>
            <span>{t("User & Accounts")}</span>
          </NavLink>
          <NavLink
            to="/catalogue"
            end
            className={({ isActive }) => `app-nav-link${isActive ? " app-nav-link-active" : ""}`}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 7h18l-1.6 9H5L3 7Zm0 0L2 4H1m7 12a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm9 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z" />
            </svg>
            <span>{t("Cart Catalogue")}</span>
          </NavLink>
          <NavLink
            to="/catalogue/add"
            className={({ isActive }) => `app-nav-link${isActive ? " app-nav-link-active" : ""}`}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 5v14m-7-7h14" />
            </svg>
            <span>{t("Add Cart")}</span>
          </NavLink>
          <button className="app-nav-link w-full border-0 bg-transparent text-left" type="button" onClick={signOut}>
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path strokeLinecap="round" strokeLinejoin="round" d="M10 17l5-5-5-5m5 5H3m9-9h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" />
            </svg>
            <span>{t("Sign out")}</span>
          </button>
        </nav>
      </aside>

      <main className="min-w-0 flex-1">
        <Routes>
          <Route path="/" element={<Navigate to="/accounts" replace />} />
          <Route path="/accounts" element={<MainAccounts />} />
          <Route path="/renters/add" element={<AddRenter />} />
          <Route path="/rent-collector" element={<RentCollector />} />
          <Route path="/user-accounts" element={<UserAccounts />} />
          <Route path="/catalogue" element={<CartCatalogue />} />
          <Route path="/catalogue/add" element={<AddCart />} />
          <Route path="*" element={<Navigate to="/accounts" replace />} />
        </Routes>
      </main>
    </div>
  );
}
