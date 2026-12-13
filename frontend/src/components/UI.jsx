import { AlertCircle, LoaderCircle } from "lucide-react";
import { useLanguage } from "../i18n/LanguageContext.jsx";

export function Button({ children, variant = "primary", className = "", type = "button", ...props }) {
  return <button type={type} className={`button button-${variant} ${className}`} {...props}>{children}</button>;
}

export function Field({ label, className = "", ...props }) {
  return <label className={`field ${className}`}><span>{label}</span><input {...props} /></label>;
}

export function SelectField({ label, children, className = "", ...props }) {
  return <label className={`field ${className}`}><span>{label}</span><select {...props}>{children}</select></label>;
}

export function LoadingState({ label = "Loading your workspace…" }) {
  const { t } = useLanguage();
  return <div className="loading-state"><LoaderCircle className="spin" size={20} aria-hidden="true" /><span>{t(label)}</span></div>;
}

export function ErrorState({ error, onRetry }) {
  const { t } = useLanguage();
  return (
    <div className="error-state" role="alert">
      <AlertCircle size={20} />
      <span>{t(error?.response?.data?.message || error?.message || "We couldn't load this information.")}</span>
      {onRetry && <button className="text-button" onClick={onRetry}>{t("Try again")}</button>}
    </div>
  );
}

export function EmptyState({ title, description, action }) {
  return <div className="empty-state"><span className="empty-icon">✳</span><h3>{title}</h3><p>{description}</p>{action}</div>;
}

export function StatusBadge({ status }) {
  const { t } = useLanguage();
  const labels = { available: "Available", rented: "On rent", maintenance: "Maintenance", active: "Active", closed: "Closed" };
  return <span className={`status-badge status-${status}`}>{t(labels[status] || status)}</span>;
}

export function Currency({ value = 0 }) {
  const { language } = useLanguage();
  return <>₹{Number(value || 0).toLocaleString(language === "ta" ? "ta-IN" : "en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}</>;
}

export function PageHeader({ eyebrow, title, description, action }) {
  return <div className="page-header"><div>{eyebrow && <span className="eyebrow">{eyebrow}</span>}<h1>{title}</h1>{description && <p>{description}</p>}</div>{action}</div>;
}

export function Skeleton({ className = "" }) {
  return <div className={`skeleton ${className}`} aria-hidden="true" />;
}
