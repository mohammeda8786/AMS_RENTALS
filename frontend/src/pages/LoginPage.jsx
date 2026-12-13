import { lazy, Suspense, useState } from "react";
import { ArrowLeft, ArrowRight, Eye, EyeOff, ShieldCheck } from "lucide-react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { useAuth } from "../auth/AuthContext.jsx";
import { Button, Field } from "../components/UI.jsx";
import { useLanguage } from "../i18n/LanguageContext.jsx";

const CartScene = lazy(() => import("../components/CartScene.jsx"));

const words = {
  en: {
    welcome: "WELCOME TO AMS RENT",
    loginTitle: "Welcome back",
    loginSubtitle: "Sign in with your email and password.",
    registerTitle: "Create your account",
    registerSubtitle: "Create a customer account with your email address.",
    name: "Your name",
    email: "Email address",
    password: "Password",
    confirmPassword: "Confirm password",
    signIn: "Sign in",
    signingIn: "Signing in…",
    register: "Create account",
    registering: "Creating account…",
    createLink: "Create an account",
    signInLink: "Already have an account? Sign in",
    invite: "Owner-issued activation credential (optional)",
    inviteHint: "Leave blank for a new customer account. Use a credential from your owner to activate an existing business account.",
    customerNote: "Public registration creates a customer account. Owners and collectors can only join through an owner-issued credential.",
    ownerSetupLink: "Initial owner setup",
    ownerTitle: "Set up your business",
    setupCredential: "Owner setup credential",
    businessName: "Business name",
    setupHelp: "An administrator must generate a single-use setup credential on the server.",
    setupOwner: "Create owner account",
    forgot: "Forgot password?",
    resetTitle: "Reset your password",
    resetCredential: "Owner-issued reset or recovery credential",
    resetHelp: "Contact the owner in person. They must verify your identity and issue a one-time credential.",
    reset: "Set new password",
    resetting: "Resetting…",
    backToSignIn: "Back to sign in",
    mismatch: "Passwords do not match.",
    loginError: "We couldn't sign you in. Check your email and password and try again.",
    genericError: "We couldn't complete that request. Check the details and try again.",
    resetSuccess: "Password reset. Sign in with your new password.",
    passwordHint: "Use at least 12 characters. A unique passphrase is a good choice.",
    security: "Protected by self-hosted email and password authentication",
    restoreError: "Your secure session could not be checked. Check your connection and try again.",
    logoutFailed: "This device signed out locally, but the server could not revoke the session. Try again when online.",
    artEyebrow: "A LITTLE LESS HASSLE. A LOT MORE POSSIBILITY.",
    heroFirst: "Your business",
    heroSecond: "has places to go.",
    heroDescription: "One calm place to keep your carts, customers and collections moving.",
    artTagline: "Built for everyday entrepreneurs",
    backHome: "Back to home",
    showPassword: "Show password",
    hidePassword: "Hide password",
    copyright: "All rights reserved.",
  },
  ta: {
    welcome: "AMS RENT-க்கு வரவேற்கிறோம்",
    loginTitle: "மீண்டும் வருக",
    loginSubtitle: "மின்னஞ்சல் மற்றும் கடவுச்சொல் மூலம் உள்நுழையுங்கள்.",
    registerTitle: "உங்கள் கணக்கை உருவாக்குங்கள்",
    registerSubtitle: "மின்னஞ்சல் முகவரியுடன் வாடிக்கையாளர் கணக்கை உருவாக்குங்கள்.",
    name: "உங்கள் பெயர்",
    email: "மின்னஞ்சல் முகவரி",
    password: "கடவுச்சொல்",
    confirmPassword: "கடவுச்சொல்லை உறுதிப்படுத்துங்கள்",
    signIn: "உள்நுழையுங்கள்",
    signingIn: "உள்நுழைகிறது…",
    register: "கணக்கை உருவாக்கு",
    registering: "கணக்கு உருவாகிறது…",
    createLink: "கணக்கை உருவாக்குங்கள்",
    signInLink: "ஏற்கனவே கணக்கு உள்ளதா? உள்நுழையுங்கள்",
    invite: "உரிமையாளர் வழங்கிய செயல்படுத்தும் குறியீடு (விருப்பம்)",
    inviteHint: "புதிய வாடிக்கையாளர் கணக்கிற்கு காலியாக விடுங்கள். ஏற்கனவே உள்ள வணிகக் கணக்கைச் செயல்படுத்த உரிமையாளர் வழங்கிய குறியீட்டைப் பயன்படுத்துங்கள்.",
    customerNote: "பொது பதிவு வாடிக்கையாளர் கணக்கை உருவாக்கும். உரிமையாளர் மற்றும் சேகரிப்பாளர் கணக்குகள் உரிமையாளர் வழங்கும் குறியீட்டுடன் மட்டுமே சேரலாம்.",
    ownerSetupLink: "முதல் உரிமையாளர் அமைப்பு",
    ownerTitle: "உங்கள் வணிகத்தை அமைக்கவும்",
    setupCredential: "உரிமையாளர் அமைப்பு குறியீடு",
    businessName: "வணிகப் பெயர்",
    setupHelp: "சேவையகத்தில் நிர்வாகி ஒருமுறை பயன்படுத்தும் அமைப்பு குறியீட்டை உருவாக்க வேண்டும்.",
    setupOwner: "உரிமையாளர் கணக்கை உருவாக்கு",
    forgot: "கடவுச்சொல் மறந்துவிட்டதா?",
    resetTitle: "கடவுச்சொல்லை மீட்டமை",
    resetCredential: "உரிமையாளர் வழங்கிய மீட்டமைப்பு குறியீடு",
    resetHelp: "உரிமையாளரை நேரில் தொடர்புகொள்ளுங்கள். அவர் உங்கள் அடையாளத்தை உறுதிப்படுத்தி ஒருமுறை குறியீட்டை வழங்குவார்.",
    reset: "புதிய கடவுச்சொல் அமை",
    resetting: "மீட்டமைக்கிறது…",
    backToSignIn: "உள்நுழைவுக்குத் திரும்பு",
    mismatch: "கடவுச்சொற்கள் பொருந்தவில்லை.",
    loginError: "உள்நுழைய முடியவில்லை. மின்னஞ்சல் மற்றும் கடவுச்சொல்லைச் சரிபார்க்கவும்.",
    genericError: "கோரிக்கையை முடிக்க முடியவில்லை. விவரங்களைச் சரிபார்க்கவும்.",
    resetSuccess: "கடவுச்சொல் மீட்டமைக்கப்பட்டது. புதிய கடவுச்சொல்லுடன் உள்நுழையுங்கள்.",
    passwordHint: "குறைந்தது 12 எழுத்துகள் பயன்படுத்துங்கள். தனித்துவமான சொற்றொடர் நல்ல தேர்வு.",
    security: "சுயமாக வழங்கப்படும் மின்னஞ்சல் மற்றும் கடவுச்சொல் பாதுகாப்பு",
    restoreError: "பாதுகாப்பான அமர்வைச் சரிபார்க்க முடியவில்லை. இணைய இணைப்பைச் சரிபார்த்து மீண்டும் முயற்சிக்கவும்.",
    logoutFailed: "இந்த சாதனத்திலிருந்து வெளியேறிவிட்டீர்கள். சேவையகத்தால் அமர்வை நீக்க முடியவில்லை; இணையம் வந்ததும் மீண்டும் முயற்சிக்கவும்.",
    artEyebrow: "குறைந்த சிரமம். அதிக வாய்ப்புகள்.",
    heroFirst: "உங்கள் வணிகம்",
    heroSecond: "முன்னேறத் தயாராக உள்ளது.",
    heroDescription: "உங்கள் வண்டிகள், வாடிக்கையாளர்கள் மற்றும் வசூல்களை ஒரே இடத்தில் எளிதாக நிர்வகிக்கலாம்.",
    artTagline: "தினசரி தொழில்முனைவோருக்காக உருவாக்கப்பட்டது",
    backHome: "முகப்புக்குத் திரும்பு",
    showPassword: "கடவுச்சொல்லைக் காட்டு",
    hidePassword: "கடவுச்சொல்லை மறை",
    copyright: "அனைத்து உரிமைகளும் பாதுகாக்கப்பட்டவை.",
  },
};

function PasswordField({
  label,
  value,
  onChange,
  visible,
  onToggle,
  autoComplete,
  minLength = 12,
  showPasswordLabel,
  hidePasswordLabel,
}) {
  return (
    <label className="field password-field">
      <span>{label}</span>
      <div className="password-input-wrap">
        <input
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          required
          minLength={minLength}
          maxLength={128}
          aria-label={label}
        />
        <button type="button" className="password-visibility" aria-label={visible ? hidePasswordLabel : showPasswordLabel} onClick={onToggle}>
          {visible ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </div>
    </label>
  );
}

function getError(error, fallback) {
  return error.response?.data?.message || fallback;
}

export default function LoginPage() {
  const { user, ready, sessionError, signIn, register, registerOwner, resetPassword } = useAuth();
  const { language, setLanguage } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const [mode, setMode] = useState(location.pathname === "/register" ? "register" : "login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [credential, setCredential] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const text = words[language];

  if (ready && user) return <Navigate to="/accounts" replace />;

  function chooseMode(nextMode) {
    setMode(nextMode);
    setError("");
    setNotice("");
    setPassword("");
    setConfirmPassword("");
    if (nextMode === "register") navigate("/register", { replace: true });
    else navigate("/login", { replace: true });
  }

  function validatePasswords() {
    if (password !== confirmPassword) {
      setError(text.mismatch);
      return false;
    }
    return true;
  }

  async function submitLogin(event) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      await signIn({ email: email.trim().toLowerCase(), password });
      navigate("/accounts", { replace: true });
    } catch (requestError) {
      setError(getError(requestError, text.loginError));
    } finally {
      setLoading(false);
    }
  }

  async function submitRegister(event) {
    event.preventDefault();
    setError("");
    if (!validatePasswords()) return;
    setLoading(true);
    try {
      await register({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
        confirmPassword,
        ...(credential.trim() ? { credential: credential.trim() } : {}),
      });
      navigate("/accounts", { replace: true });
    } catch (requestError) {
      setError(getError(requestError, text.genericError));
    } finally {
      setLoading(false);
    }
  }

  async function submitOwner(event) {
    event.preventDefault();
    setError("");
    if (!validatePasswords()) return;
    setLoading(true);
    try {
      await registerOwner({
        setupCredential: credential.trim(),
        email: email.trim().toLowerCase(),
        name: name.trim(),
        businessName: businessName.trim(),
        password,
        confirmPassword,
      });
      navigate("/accounts", { replace: true });
    } catch (requestError) {
      setError(getError(requestError, text.genericError));
    } finally {
      setLoading(false);
    }
  }

  async function submitReset(event) {
    event.preventDefault();
    setError("");
    if (!validatePasswords()) return;
    setLoading(true);
    try {
      await resetPassword({ credential: credential.trim(), password, confirmPassword });
      setCredential("");
      setPassword("");
      setConfirmPassword("");
      chooseMode("login");
      setNotice(text.resetSuccess);
    } catch (requestError) {
      setError(getError(requestError, text.genericError));
    } finally {
      setLoading(false);
    }
  }

  const submit = mode === "login" ? submitLogin : mode === "register" ? submitRegister : mode === "owner" ? submitOwner : submitReset;
  const submitLabel = mode === "login"
    ? loading ? text.signingIn : text.signIn
    : mode === "register"
      ? loading ? text.registering : text.register
      : mode === "owner"
        ? loading ? text.registering : text.setupOwner
        : loading ? text.resetting : text.reset;
  const heading = mode === "login" ? text.loginTitle
    : mode === "register" ? text.registerTitle
      : mode === "owner" ? text.ownerTitle : text.resetTitle;

  return (
    <div className="login-page">
      <section className="login-art-panel">
        <div className="login-art-orb" />
        <Link className="brand-lockup login-brand rounded-2xl bg-white/95 p-2 shadow-lg" to="/" aria-label="AMS Rentals home">
          <img className="h-[76px] w-[120px] object-contain" src="/images/ams-rentals-logo.png" alt="AMS Rentals" />
        </Link>
        <div className="login-art-copy">
          <span className="eyebrow eyebrow-light">{text.artEyebrow}</span>
          <h1>{text.heroFirst}<br />{text.heroSecond}</h1>
          <p>{text.heroDescription}</p>
        </div>
        <div className="login-scene">
          <Suspense fallback={<div className="scene-fallback" aria-label="Pushcart illustration" />}>
            <CartScene compact />
          </Suspense>
        </div>
        <div className="login-art-footer"><span>✳</span> {text.artTagline}</div>
      </section>
      <section className="login-form-panel">
        <Link className="back-home" to="/"><ArrowLeft size={16} /> {text.backHome}</Link>
        <motion.div className="login-form-wrap" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }} lang={language === "ta" ? "ta" : "en"}>
          <div className="login-language">
            <button type="button" className={language === "en" ? "active" : ""} onClick={() => setLanguage("en")} aria-pressed={language === "en"}>English</button>
            <button type="button" className={language === "ta" ? "active" : ""} onClick={() => setLanguage("ta")} aria-pressed={language === "ta"}>தமிழ்</button>
          </div>
          {location.state?.logoutFailed && <div className="login-error" role="alert">{text.logoutFailed}</div>}
          {sessionError && <div className="login-error" role="alert">{text.restoreError}</div>}
          <span className="eyebrow">{mode === "login" ? text.welcome : mode === "owner" ? text.ownerTitle : heading}</span>
          <h2>{heading}</h2>
          {mode === "login" && <p className="login-subtitle">{text.loginSubtitle}</p>}
          {mode === "register" && <p className="login-subtitle">{text.registerSubtitle}</p>}
          {mode === "owner" && <p className="login-subtitle">{text.setupHelp}</p>}
          {mode === "reset" && <p className="login-subtitle">{text.resetHelp}</p>}
          {notice && <div className="login-notice" role="status">{notice}</div>}

          <form onSubmit={submit} className="login-form">
            {mode === "register" && <>
              <Field label={text.name} value={name} onChange={(event) => setName(event.target.value)} required minLength={2} maxLength={100} autoComplete="name" />
              <Field label={text.invite} value={credential} onChange={(event) => setCredential(event.target.value)} autoComplete="off" />
              <p className="login-hint">{text.inviteHint}</p>
            </>}
            {mode === "owner" && <>
              <Field label={text.setupCredential} value={credential} onChange={(event) => setCredential(event.target.value)} required autoComplete="off" />
              <Field label={text.name} value={name} onChange={(event) => setName(event.target.value)} required minLength={2} maxLength={100} autoComplete="name" />
              <Field label={text.businessName} value={businessName} onChange={(event) => setBusinessName(event.target.value)} required minLength={2} maxLength={120} />
            </>}
            {mode === "reset" && <Field label={text.resetCredential} value={credential} onChange={(event) => setCredential(event.target.value)} required autoComplete="off" />}
            {mode !== "reset" && <Field label={text.email} type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required maxLength={254} />}
            <PasswordField
              label={mode === "reset" ? text.password : text.password}
              value={password}
              onChange={setPassword}
              visible={visible}
              onToggle={() => setVisible(!visible)}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              minLength={mode === "login" ? 1 : 12}
              showPasswordLabel={text.showPassword}
              hidePasswordLabel={text.hidePassword}
            />
            {mode !== "login" && <PasswordField
              label={text.confirmPassword}
              value={confirmPassword}
              onChange={setConfirmPassword}
              visible={visible}
              onToggle={() => setVisible(!visible)}
              autoComplete="new-password"
              showPasswordLabel={text.showPassword}
              hidePasswordLabel={text.hidePassword}
            />}
            {mode !== "login" && <p className="login-hint">{text.passwordHint}</p>}
            {mode === "register" && <p className="login-hint">{text.customerNote}</p>}
            {error && <div className="login-error" role="alert">{error}</div>}
            <Button className="login-submit" type="submit" disabled={loading}>
              {mode === "login" && <ShieldCheck size={17} />}
              {submitLabel}
              <ArrowRight size={17} />
            </Button>
          </form>

          {mode === "login" && <div className="auth-options">
            <button type="button" className="auth-link" onClick={() => chooseMode("reset")}>{text.forgot}</button>
            <Link className="auth-link" to="/register" onClick={() => { setMode("register"); setError(""); }}>{text.createLink}</Link>
          </div>}
          {mode === "register" && <div className="auth-options">
            <button type="button" className="auth-link" onClick={() => chooseMode("login")}>{text.signInLink}</button>
            <button type="button" className="auth-link" onClick={() => chooseMode("owner")}>{text.ownerSetupLink}</button>
          </div>}
          {(mode === "reset" || mode === "owner") && <button type="button" className="auth-secondary" onClick={() => chooseMode("login")}>{text.backToSignIn}</button>}
          <div className="login-security"><ShieldCheck size={13} /> {text.security}</div>
        </motion.div>
        <span className="login-legal">© {new Date().getFullYear()} AMS Rent. {text.copyright}</span>
      </section>
    </div>
  );
}
