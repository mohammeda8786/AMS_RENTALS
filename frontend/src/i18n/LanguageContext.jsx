import { createContext, useContext, useEffect, useMemo, useState } from "react";

const LANGUAGE_STORAGE_KEY = "ams-rent-language";
const LanguageContext = createContext(null);

const tamil = {
  "Menu": "பட்டி",
  "Sign out": "வெளியேறு",
  "English": "ஆங்கிலம்",
  "தமிழ்": "தமிழ்",
  "owner": "உரிமையாளர்",
  "collector": "வசூலிப்பாளர்",
  "customer": "வாடிக்கையாளர்",
  "OWNER": "உரிமையாளர்",
  "Language": "மொழி",
  "Main navigation": "முதன்மை வழிசெலுத்தல்",
  "Thallu Vandi Rentals": "தள்ளுவண்டி வாடகை",
  "e.g. CART-01": "எ.கா. CART-01",
  "Checking your secure session…": "உங்கள் பாதுகாப்பான அமர்வைச் சரிபார்க்கிறது…",
  "Loading your workspace…": "உங்கள் பணிப்பகுதி ஏற்றப்படுகிறது…",
  "We couldn't load this information.": "இந்தத் தகவலை ஏற்ற முடியவில்லை.",
  "Owner access required": "உரிமையாளர் அணுகல் தேவை",
  "This workspace is available to the owner account. Signed in as {email}.": "இந்தப் பணிப்பகுதியை உரிமையாளர் கணக்கு மட்டுமே பயன்படுத்தலாம். {email} ஆக உள்நுழைந்துள்ளீர்கள்.",
  "No menus assigned": "பட்டிகள் ஒதுக்கப்படவில்லை",
  "Contact the owner to request access to a workspace menu.": "பணிப்பகுதி பட்டியைப் பயன்படுத்த உரிமையாளரைத் தொடர்புகொள்ளுங்கள்.",
  "Collector workspace": "வசூலிப்பாளர் பணிப்பகுதி",
  "Customer workspace": "வாடிக்கையாளர் பணிப்பகுதி",
  "Rent Collector": "வாடகை வசூல்",
  "Cart Catalogue": "வண்டி பட்டியல்",
  "User & Accounts": "பயனர்கள் மற்றும் கணக்குகள்",
  "Add Cart": "வண்டியைச் சேர்",
  "Owner has full access": "உரிமையாளருக்கு முழு அணுகல்",
  "The owner has full access. Assign each account its allowed menus and invite collectors with a one-time activation credential.": "உரிமையாளருக்கு முழு அணுகல் உள்ளது. ஒவ்வொரு கணக்கிற்கும் அனுமதிக்கப்பட்ட பட்டிகளை ஒதுக்கி, ஒருமுறை செயல்படுத்தும் குறியீட்டுடன் வசூலிப்பாளர்களை அழைக்கவும்.",
  "SECURE INVITATION": "பாதுகாப்பான அழைப்பு",
  "Add a collector": "வசூலிப்பாளரைச் சேர்",
  "Collectors set their own password on the registration page. Owner credentials are never issued from this form.": "பதிவுப் பக்கத்தில் வசூலிப்பாளர்கள் தங்கள் கடவுச்சொல்லை அமைப்பார்கள். இந்தப் படிவம் உரிமையாளர் உள்நுழைவு விவரங்களை வழங்காது.",
  "Collector name": "வசூலிப்பாளர் பெயர்",
  "Email address": "மின்னஞ்சல் முகவரி",
  "Phone number": "தொலைபேசி எண்",
  "(optional)": "(விருப்பத்தேர்வு)",
  "Create invitation": "அழைப்பை உருவாக்கு",
  "Creating invitation...": "அழைப்பு உருவாக்கப்படுகிறது...",
  "Create collector invitation": "வசூலிப்பாளர் அழைப்பை உருவாக்கு",
  "One-time activation credential": "ஒருமுறை பயன்படுத்தும் செயல்படுத்தல் குறியீடு",
  "Expires {date} and is shown only once. Give it to the collector privately.": "{date} அன்று காலாவதியாகும்; ஒருமுறை மட்டுமே காட்டப்படும். இதை வசூலிப்பாளரிடம் தனிப்பட்ட முறையில் வழங்கவும்.",
  "Copy credential": "குறியீட்டை நகலெடு",
  "Copied. Share it privately; it can only be used once.": "நகலெடுக்கப்பட்டது. தனிப்பட்ட முறையில் பகிரவும்; ஒருமுறை மட்டுமே பயன்படுத்தலாம்.",
  "Copy was unavailable. Select and copy the credential manually.": "நகலெடுக்க முடியவில்லை. குறியீட்டைத் தேர்ந்தெடுத்து கைமுறையாக நகலெடுக்கவும்.",
  "ROLE-BASED ACCESS": "பங்கு அடிப்படையிலான அணுகல்",
  "Business accounts": "வணிகக் கணக்குகள்",
  "Refresh": "புதுப்பி",
  "Loading business accounts…": "வணிகக் கணக்குகள் ஏற்றப்படுகின்றன…",
  "No accounts have been created for this business yet.": "இந்த வணிகத்திற்கான கணக்குகள் இன்னும் உருவாக்கப்படவில்லை.",
  "Name / contact": "பெயர் / தொடர்பு",
  "Role": "பங்கு",
  "Status": "நிலை",
  "Account control": "கணக்குக் கட்டுப்பாடு",
  "No email yet": "மின்னஞ்சல் இல்லை",
  "Active": "செயலில் உள்ளது",
  "Awaiting activation": "செயல்படுத்துவதற்காகக் காத்திருக்கிறது",
  "Disabled": "முடக்கப்பட்டது",
  "Owner account": "உரிமையாளர் கணக்கு",
  "Assign menus": "பட்டிகளை ஒதுக்கு",
  "Close menu assignment": "பட்டி ஒதுக்கீட்டை மூடு",
  "Enable": "செயல்படுத்து",
  "Disable": "முடக்கு",
  "Updating...": "புதுப்பிக்கப்படுகிறது...",
  "Menus for {name}": "{name}க்கான பட்டிகள்",
  "Save menus": "பட்டிகளைச் சேமி",
  "Cancel": "ரத்து செய்",
  "User & Accounts stays owner-only. Saving revokes this account’s current sessions.": "பயனர்கள் மற்றும் கணக்குகள் உரிமையாளருக்கு மட்டுமே. சேமித்தால் இந்தக் கணக்கின் தற்போதைய அமர்வுகள் ரத்து செய்யப்படும்.",
  "Collector account is ready. Share the activation credential with them privately.": "வசூலிப்பாளர் கணக்கு தயாராக உள்ளது. செயல்படுத்தல் குறியீட்டை அவரிடம் தனிப்பட்ட முறையில் பகிரவும்.",
  "Could not complete the request.": "கோரிக்கையை முடிக்க முடியவில்லை.",
  "Could not complete that request. Check the details and try again.": "அந்தக் கோரிக்கையை முடிக்க முடியவில்லை. விவரங்களைச் சரிபார்த்து மீண்டும் முயற்சிக்கவும்.",
  "e.g. Door Vandi": "எ.கா. கதவு வண்டி",
  "e.g. 50": "எ.கா. 50",
  "e.g. 1000": "எ.கா. 1000",
  "Set new password": "புதிய கடவுச்சொல்லை அமை",
  "e.g. 50 or To be confirmed": "எ.கா. 50 அல்லது உறுதிப்படுத்தப்படவில்லை",
  "e.g. 1000 or To be confirmed": "எ.கா. 1000 அல்லது உறுதிப்படுத்தப்படவில்லை",
  "Enter a cart name and valid rent and advance amounts.": "வண்டியின் பெயர், சரியான வாடகை மற்றும் முன்பணத் தொகைகளை உள்ளிடுங்கள்.",
  "Available cart models": "கிடைக்கும் வண்டி வகைகள்",
  "{name} cart": "{name} வண்டி",
  "Assign menus for {name}?": "{name}க்கு பட்டிகளை ஒதுக்கவா?",
  "{action} {name}'s account? Existing sessions will be revoked.": "{name} கணக்கை {action}வா? தற்போதைய அமர்வுகள் ரத்து செய்யப்படும்.",
  "activate": "செயல்படுத்து",
  "deactivate": "முடக்கு",
  "{name}'s account was {status}.": "{name} கணக்கு {status}.",
  "activated": "செயல்படுத்தப்பட்டது",
  "deactivated": "முடக்கப்பட்டது",
  "{name}'s menu access was updated. Their current session was revoked.": "{name}க்கான பட்டி அணுகல் புதுப்பிக்கப்பட்டது. அவருடைய தற்போதைய அமர்வு ரத்து செய்யப்பட்டது.",
  "Edit": "திருத்து",
  "Daily rental": "தினசரி வாடகை",
  "Advance": "முன்பணம்",
  "Could not save these changes in the browser. Try a smaller photo or free some browser storage.": "இந்த மாற்றங்களை உலாவியில் சேமிக்க முடியவில்லை. சிறிய புகைப்படத்தைத் தேர்ந்தெடுக்கவும் அல்லது உலாவி சேமிப்பிடத்தை காலி செய்யவும்.",
  "Cart name": "வண்டியின் பெயர்",
  "Daily rent (₹ / day)": "தினசரி வாடகை (₹ / நாள்)",
  "Advance (₹)": "முன்பணம் (₹)",
  "Cart photo": "வண்டிப் புகைப்படம்",
  "Show": "காட்டு",
  "Hide": "மறை",
  "Active rentals": "நடப்பிலுள்ள வாடகைகள்",
  "Total collected": "மொத்த வசூல்",
  "Outstanding rent": "வாடகை நிலுவை",
  "RENTAL REGISTER": "வாடகைப் பதிவேடு",
  " / day": " / நாள்",
  "Returned": "திருப்பி அளிக்கப்பட்டது",
  "Enter renter and rental details. Rent starts on the pickup date at or before 10:00 a.m. IST, or the next day for later pickups.": "வாடகையாளர் மற்றும் வாடகை விவரங்களை உள்ளிடுங்கள். இந்திய நேரப்படி காலை 10 மணிக்குள் வண்டியை எடுத்தால் அன்றே வாடகை தொடங்கும்; அதற்குப் பிறகு எடுத்தால் மறுநாள் தொடங்கும்.",
  "Rental details": "வாடகை விவரங்கள்",
  "Renter name": "வாடகையாளர் பெயர்",
  "Renter Aadhaar number": "வாடகையாளர் ஆதார் எண்",
  "Encrypted in the database; masked in Main Accounts.": "தரவுத்தளத்தில் குறியாக்கம் செய்யப்படும்; முதன்மைக் கணக்குகளில் மறைக்கப்படும்.",
  "Rented cart type": "வாடகைக்கு எடுத்த வண்டி வகை",
  "Choose a cart type": "வண்டி வகையைத் தேர்ந்தெடுக்கவும்",
  "set an exact price first": "முதலில் துல்லியமான விலையை அமைக்கவும்",
  "Daily rent": "தினசரி வாடகை",
  "Daily rent from catalogue": "பட்டியலிலுள்ள தினசரி வாடகை",
  "Pickup date and time (IST)": "வண்டி எடுத்த தேதி மற்றும் நேரம் (இந்திய நேரம்)",
  "View Main Accounts": "முதன்மைக் கணக்குகளைப் பார்",
  "Record cash or online collections. Each payment immediately reduces the renter’s outstanding balance.": "ரொக்கம் அல்லது இணையவழி வசூலைப் பதிவு செய்யுங்கள். ஒவ்வொரு கட்டணமும் வாடகை நிலுவையைக் குறைக்கும்.",
  "Payment history": "கட்டண வரலாறு",
  "Loading payments…": "கட்டணங்கள் ஏற்றப்படுகின்றன…",
  "Balance": "நிலுவை",
  "Renter": "வாடகையாளர்",
  "CART CATALOGUE": "வண்டிப் பட்டியல்",
  "due": "நிலுவை",
  " paid": " செலுத்தப்பட்டது",
  " total": " மொத்தம்",
  "Aadhaar": "ஆதார்",
  "Action": "செயல்",
  "Add Renter": "வாடகையாளரைச் சேர்",
  "Add a cart": "வண்டியைச் சேர்",
  "Add renter": "வாடகையாளரைச் சேர்",
  "Add to catalogue": "பட்டியலில் சேர்",
  "Adding cart...": "வண்டி சேர்க்கப்படுகிறது...",
  "Amount": "தொகை",
  "Amount (₹)": "தொகை (₹)",
  "Amount received": "பெறப்பட்ட தொகை",
  "Amount received from {name}": "{name}யிடமிருந்து பெற்ற தொகை",
  "Balance remaining": "மீதமுள்ள நிலுவை",
  "Browse our cart models and daily rental prices.": "வண்டி வகைகள் மற்றும் தினசரி வாடகைத் தொகைகளைப் பாருங்கள்.",
  "COLLECTION REGISTER": "வசூல் பதிவேடு",
  "Cart / renter": "வண்டி / வாடகையாளர்",
  "Cart details": "வண்டி விவரங்கள்",
  "Cart number": "வண்டி எண்",
  "Cart type / rent per day": "வண்டி வகை / தினசரி வாடகை",
  "Cash (in person)": "ரொக்கம் (நேரில்)",
  "Choose a photo smaller than 2 MB.": "2 MB-ஐ விடச் சிறிய புகைப்படத்தைத் தேர்ந்தெடுக்கவும்.",
  "Choose an image file for the cart photo.": "வண்டிப் புகைப்படத்திற்கு படக் கோப்பைத் தேர்ந்தெடுக்கவும்.",
  "Contact / address": "தொடர்பு / முகவரி",
  "Could not read the selected photo. Please try another image.": "தேர்ந்தெடுத்த புகைப்படத்தைப் படிக்க முடியவில்லை. வேறு படத்தை முயற்சிக்கவும்.",
  "Could not save this cart in the browser. Try a smaller photo or free some browser storage.": "இந்த வண்டியை உலாவியில் சேமிக்க முடியவில்லை. சிறிய புகைப்படத்தைத் தேர்ந்தெடுக்கவும் அல்லது உலாவி சேமிப்பிடத்தை காலி செய்யவும்.",
  "Creating rental...": "வாடகை உருவாக்கப்படுகிறது...",
  "Date / renter": "தேதி / வாடகையாளர்",
  "Days / total rent": "நாட்கள் / மொத்த வாடகை",
  "Edit {name}": "{name}யைத் திருத்து",
  "Enter a valid payment amount.": "சரியான கட்டணத் தொகையை உள்ளிடுங்கள்.",
  "Enter a valid pickup date and time.": "சரியான வண்டி எடுக்கும் தேதியையும் நேரத்தையும் உள்ளிடுங்கள்.",
  "Enter its details to add a cart model to the catalogue. A photo is optional.": "வண்டி வகையைப் பட்டியலில் சேர்க்க அதன் விவரங்களை உள்ளிடுங்கள். புகைப்படம் விருப்பமானது.",
  "Enter the amount received and choose how it was paid in that renter’s row.": "பெற்ற தொகையை உள்ளிட்டு, அந்த வாடகையாளர் வரியில் கட்டண முறையைத் தேர்ந்தெடுக்கவும்.",
  "Enter the cart name, daily rent, and advance amount.": "வண்டியின் பெயர், தினசரி வாடகை மற்றும் முன்பணத்தை உள்ளிடுங்கள்.",
  "Leave blank to keep the current photo.": "தற்போதைய புகைப்படத்தை வைத்திருக்க காலியாக விடவும்.",
  "Loading rental accounts…": "வாடகையாளர் கணக்குகள் ஏற்றப்படுகின்றன…",
  "Loading renter balances…": "வாடகையாளர் நிலுவைகள் ஏற்றப்படுகின்றன…",
  "Main Accounts": "முதன்மைக் கணக்குகள்",
  "Mark cart {cartNumber} as returned? Rent will stop accruing.": "{cartNumber} வண்டியைத் திருப்பி அளித்ததாகக் குறிக்கவா? அதன் பிறகு வாடகை கணக்கிடப்படாது.",
  "Mark returned": "திருப்பி அளித்ததாகக் குறி",
  "Mode": "முறை",
  "New entries are saved in this browser only.": "புதிய பதிவுகள் இந்த உலாவியில் மட்டுமே சேமிக்கப்படும்.",
  "No payments recorded yet.": "கட்டணங்கள் இன்னும் பதிவு செய்யப்படவில்லை.",
  "No rental accounts yet.": "வாடகையாளர் கணக்குகள் இன்னும் இல்லை.",
  "No renters have an outstanding balance.": "எந்த வாடகையாளருக்கும் தொகை நிலுவை இல்லை.",
  "Not recorded": "பதிவு செய்யப்படவில்லை",
  "OUR CART CATALOGUE": "எங்கள் வண்டிப் பட்டியல்",
  "OWNER COLLECTION LEDGER": "உரிமையாளர் வசூல் கணக்கேடு",
  "OWNER WORKSPACE": "உரிமையாளர் பணிப்பகுதி",
  "Online": "இணையவழி",
  "Paid / balance": "செலுத்தியது / நிலுவை",
  " due": " நிலுவை",
  "Payment cannot be more than the outstanding balance.": "கட்டணத் தொகை நிலுவையைவிட அதிகமாக இருக்கக்கூடாது.",
  "Payment mode": "கட்டண முறை",
  "Payment mode for {name}": "{name}க்கான கட்டண முறை",
  "Payment recorded and the renter balance updated.": "கட்டணம் பதிவு செய்யப்பட்டது; வாடகையாளர் நிலுவை புதுப்பிக்கப்பட்டது.",
  "Payments recorded": "பதிவு செய்யப்பட்ட கட்டணங்கள்",
  "Rent and advance must be valid amounts of zero or more.": "வாடகையும் முன்பணமும் பூஜ்ஜியம் அல்லது அதற்கு மேற்பட்ட சரியான தொகையாக இருக்க வேண்டும்.",
  "Rent due": "செலுத்த வேண்டிய வாடகை",
  "Renter accounts": "வாடகையாளர் கணக்குகள்",
  "Renter added. The rental is now listed in Main Accounts.": "வாடகையாளர் சேர்க்கப்பட்டார். வாடகை இப்போது முதன்மைக் கணக்குகளில் உள்ளது.",
  "Renter address": "வாடகையாளர் முகவரி",
  "Renter phone": "வாடகையாளர் தொலைபேசி எண்",
  "Renters with balance due": "தொகை நிலுவையுள்ள வாடகையாளர்கள்",
  "Replace cart photo": "வண்டிப் புகைப்படத்தை மாற்று",
  "Review each renter’s accrued rent, payments, and outstanding balance.": "ஒவ்வொரு வாடகையாளரின் சேர்க்கப்பட்ட வாடகை, செலுத்திய தொகை மற்றும் நிலுவையைப் பாருங்கள்.",
  "Save changes": "மாற்றங்களைச் சேமி",
  "Saving changes...": "மாற்றங்கள் சேமிக்கப்படுகின்றன...",
  "Saving...": "சேமிக்கப்படுகிறது...",
  "Select a cart model with one exact daily rent. Update its price in Cart Catalogue first.": "துல்லியமான தினசரி வாடகை உள்ள வண்டி வகையைத் தேர்ந்தெடுக்கவும். முதலில் வண்டிப் பட்டியலில் விலையைப் புதுப்பிக்கவும்.",
  "Set an exact daily price for a cart model in Cart Catalogue before creating a rental.": "வாடகையை உருவாக்குவதற்கு முன் வண்டிப் பட்டியலில் தினசரி வாடகைத் தொகையைத் துல்லியமாக அமைக்கவும்.",
  "Status / action": "நிலை / செயல்",
  "Submit": "சமர்ப்பி",
  "Thallu Vandi rental catalogue": "தள்ளுவண்டி வாடகைப் பட்டியல்",
  "Try again": "மீண்டும் முயற்சி",
  "day": "நாள்",
  "days": "நாட்கள்",
  "of ": "மொத்தத்தில் ",
  "{name} was added to the catalogue.": "{name} வண்டிப் பட்டியலில் சேர்க்கப்பட்டது.",
};

const dictionaries = { en: {}, ta: tamil };

function translate(language, text, values) {
  let result = dictionaries[language]?.[text] ?? text;
  if (values) {
    result = result.replace(/\{(\w+)\}/g, (_match, key) => values[key] ?? "");
  }
  return result;
}

export function LanguageProvider({ children }) {
  const [language, setLanguage] = useState(() => {
    const saved = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return saved === "ta" ? "ta" : "en";
  });

  useEffect(() => {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
    document.documentElement.lang = language;
  }, [language]);

  const value = useMemo(() => ({
    language,
    setLanguage,
    t: (text, values) => translate(language, text, values),
  }), [language]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const value = useContext(LanguageContext);
  if (!value) throw new Error("useLanguage must be used inside LanguageProvider");
  return value;
}

export function LanguageToggle() {
  const { language, setLanguage, t } = useLanguage();
  return (
    <div className="flex items-center gap-1 rounded-xl border border-blue-100 bg-white p-1" aria-label={t("Language")}>
      <button
        className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${language === "en" ? "bg-blue-800 text-white" : "text-slate-600 hover:bg-blue-50"}`}
        type="button"
        onClick={() => setLanguage("en")}
        aria-pressed={language === "en"}
      >
        English
      </button>
      <button
        className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${language === "ta" ? "bg-blue-800 text-white" : "text-slate-600 hover:bg-blue-50"}`}
        type="button"
        onClick={() => setLanguage("ta")}
        aria-pressed={language === "ta"}
      >
        தமிழ்
      </button>
    </div>
  );
}
