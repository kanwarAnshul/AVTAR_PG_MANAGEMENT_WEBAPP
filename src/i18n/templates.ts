import type { AppLanguage } from './translations';

/**
 * Generated English→local template dictionary.
 *
 * Each entry keeps {0}, {1}, … slots so live values are re-inserted in the
 * right place after translation. Do not edit by hand. Re-run:
 *   node scripts/extract-i18n.cjs
 *   node scripts/generate-templates.cjs
 */
export interface TemplateTranslation {
  /** English source with {0}, {1}, … placeholders. */
  pattern: string;
  /** Localized template with the same placeholders. */
  localized: string;
}

export const TEMPLATES: Record<AppLanguage, TemplateTranslation[]> = {
  "en": [
    {
      "pattern": "· Bed {0}",
      "localized": "· Bed {0}"
    },
    {
      "pattern": "· decided {0}",
      "localized": "· decided {0}"
    },
    {
      "pattern": "· Ref: {0}",
      "localized": "· Ref: {0}"
    },
    {
      "pattern": "· Room {0}",
      "localized": "· Room {0}"
    },
    {
      "pattern": "{0} · ID: {1}",
      "localized": "{0} · ID: {1}"
    },
    {
      "pattern": "{0} · Roll: {1}",
      "localized": "{0} · Roll: {1}"
    },
    {
      "pattern": "{0} {1} | {2} rooms | tap Edit to update",
      "localized": "{0} {1} | {2} rooms | tap Edit to update"
    },
    {
      "pattern": "{0} active · live broadcast to every user",
      "localized": "{0} active · live broadcast to every user"
    },
    {
      "pattern": "{0} active tenant(s) · full details, dues and direct contact",
      "localized": "{0} active tenant(s) · full details, dues and direct contact"
    },
    {
      "pattern": "{0} approved. Login is active and their notification has been sent.",
      "localized": "{0} approved. Login is active and their notification has been sent."
    },
    {
      "pattern": "{0} archived · feedback & contact details",
      "localized": "{0} archived · feedback & contact details"
    },
    {
      "pattern": "{0} Fine: {1}{2}",
      "localized": "{0} Fine: {1}{2}"
    },
    {
      "pattern": "{0} new photo(s) - Add More",
      "localized": "{0} new photo(s) - Add More"
    },
    {
      "pattern": "{0} open tickets pending action",
      "localized": "{0} open tickets pending action"
    },
    {
      "pattern": "{0} pending final authority decision",
      "localized": "{0} pending final authority decision"
    },
    {
      "pattern": "{0} pending KYC verifications",
      "localized": "{0} pending KYC verifications"
    },
    {
      "pattern": "{0} received a live notification.",
      "localized": "{0} received a live notification."
    },
    {
      "pattern": "{0} Registration: {1}",
      "localized": "{0} Registration: {1}"
    },
    {
      "pattern": "{0} unread · updates arrive live",
      "localized": "{0} unread · updates arrive live"
    },
    {
      "pattern": "{0} was verified ({1}) and is waiting for your final approval.",
      "localized": "{0} was verified ({1}) and is waiting for your final approval."
    },
    {
      "pattern": "{0}: {1} — please review before approval.",
      "localized": "{0}: {1} — please review before approval."
    },
    {
      "pattern": "{0}: empty secure link",
      "localized": "{0}: empty secure link"
    },
    {
      "pattern": "{0}'s registration was rejected and the reason was sent to them.",
      "localized": "{0}'s registration was rejected and the reason was sent to them."
    },
    {
      "pattern": "→ Out {0}",
      "localized": "→ Out {0}"
    },
    {
      "pattern": "ACTIVE ({0} chars)",
      "localized": "ACTIVE ({0} chars)"
    },
    {
      "pattern": "All ({0})",
      "localized": "All ({0})"
    },
    {
      "pattern": "Approving will PERMANENTLY delete {0}’s",
      "localized": "Approving will PERMANENTLY delete {0}’s"
    },
    {
      "pattern": "at {0}",
      "localized": "at {0}"
    },
    {
      "pattern": "Bed {0}",
      "localized": "Bed {0}"
    },
    {
      "pattern": "Bed {0} Occupied",
      "localized": "Bed {0} Occupied"
    },
    {
      "pattern": "Collected by Warden ({0})",
      "localized": "Collected by Warden ({0})"
    },
    {
      "pattern": "for {0}",
      "localized": "for {0}"
    },
    {
      "pattern": "Forced {0} mode — saved for your account",
      "localized": "Forced {0} mode — saved for your account"
    },
    {
      "pattern": "Generated {0} monthly invoices for {1}. Duplicates were safely skipped.",
      "localized": "Generated {0} monthly invoices for {1}. Duplicates were safely skipped."
    },
    {
      "pattern": "Hello! You have been invited as a Warden for AVTAR SINGH PG. Tap this link to install the app and sign in with the credentials provided by the owner: {0} If you forget your password, use \"Forgot password\" on the login screen — a recovery link will be emailed to you. Regards, AVTAR Singh PG Management",
      "localized": "Hello! You have been invited as a Warden for AVTAR SINGH PG. Tap this link to install the app and sign in with the credentials provided by the owner: {0} If you forget your password, use \"Forgot password\" on the login screen — a recovery link will be emailed to you. Regards, AVTAR Singh PG Management"
    },
    {
      "pattern": "In {0}",
      "localized": "In {0}"
    },
    {
      "pattern": "Loading {0}...",
      "localized": "Loading {0}..."
    },
    {
      "pattern": "Mark all as read ({0})",
      "localized": "Mark all as read ({0})"
    },
    {
      "pattern": "marked {0}",
      "localized": "marked {0}"
    },
    {
      "pattern": "Marked not present for {0}. The owner and warden were notified live.",
      "localized": "Marked not present for {0}. The owner and warden were notified live."
    },
    {
      "pattern": "Marked present for {0}. The owner and warden were notified live.",
      "localized": "Marked present for {0}. The owner and warden were notified live."
    },
    {
      "pattern": "No {0} Published",
      "localized": "No {0} Published"
    },
    {
      "pattern": "on {0}",
      "localized": "on {0}"
    },
    {
      "pattern": "Owner reason: {0}. Contact the PG office to correct your details.",
      "localized": "Owner reason: {0}. Contact the PG office to correct your details."
    },
    {
      "pattern": "Paying for {0}",
      "localized": "Paying for {0}"
    },
    {
      "pattern": "Payment recorded successfully! Receipt #{0} Your PDF receipt will open next — save or share it for your records.",
      "localized": "Payment recorded successfully! Receipt #{0} Your PDF receipt will open next — save or share it for your records."
    },
    {
      "pattern": "Please review your warden dashboard for {0}. Contact the owner if anything needs attention.",
      "localized": "Please review your warden dashboard for {0}. Contact the owner if anything needs attention."
    },
    {
      "pattern": "Rent for {0}",
      "localized": "Rent for {0}"
    },
    {
      "pattern": "Rent receipt {0}",
      "localized": "Rent receipt {0}"
    },
    {
      "pattern": "Requested for {0} · awaiting approval",
      "localized": "Requested for {0} · awaiting approval"
    },
    {
      "pattern": "Resend in {0}s",
      "localized": "Resend in {0}s"
    },
    {
      "pattern": "Room {0}",
      "localized": "Room {0}"
    },
    {
      "pattern": "Tenant: {0} Category: {1} Phone: {2}",
      "localized": "Tenant: {0} Category: {1} Phone: {2}"
    },
    {
      "pattern": "Theme: {0} · Tap ☀️ / 🌙 to change",
      "localized": "Theme: {0} · Tap ☀️ / 🌙 to change"
    },
    {
      "pattern": "Today {0} · {1} present · {2} active alert(s)",
      "localized": "Today {0} · {1} present · {2} active alert(s)"
    },
    {
      "pattern": "Today {0} · live alerts to all users",
      "localized": "Today {0} · live alerts to all users"
    },
    {
      "pattern": "Total Outstanding: {0}",
      "localized": "Total Outstanding: {0}"
    },
    {
      "pattern": "Verified by warden ({0}) — awaiting owner approval",
      "localized": "Verified by warden ({0}) — awaiting owner approval"
    },
    {
      "pattern": "Warden added and invited. They can sign in with {0}.",
      "localized": "Warden added and invited. They can sign in with {0}."
    },
    {
      "pattern": "Warden concern: {0}",
      "localized": "Warden concern: {0}"
    },
    {
      "pattern": "Your notice is now visible to tenants in {0}.",
      "localized": "Your notice is now visible to tenants in {0}."
    },
    {
      "pattern": "Your rent of ₹{0} is due on {1}. Please pay before the due date.",
      "localized": "Your rent of ₹{0} is due on {1}. Please pay before the due date."
    },
    {
      "pattern": "Your rent will now be due on the {0} every month.",
      "localized": "Your rent will now be due on the {0} every month."
    },
    {
      "pattern": "Your request \"{0}\" was approved.",
      "localized": "Your request \"{0}\" was approved."
    },
    {
      "pattern": "Your request \"{0}\" was rejected. Reason: {1}",
      "localized": "Your request \"{0}\" was rejected. Reason: {1}"
    }
  ],
  "hi": [
    {
      "pattern": "· Bed {0}",
      "localized": "· बिस्तर {0}"
    },
    {
      "pattern": "· decided {0}",
      "localized": "· निर्णय लिया गया {0}"
    },
    {
      "pattern": "· Ref: {0}",
      "localized": "· संदर्भ: {0}"
    },
    {
      "pattern": "· Room {0}",
      "localized": "· कमरा {0}"
    },
    {
      "pattern": "{0} · ID: {1}",
      "localized": "{0} · आईडी: {1}"
    },
    {
      "pattern": "{0} · Roll: {1}",
      "localized": "{0} · रोल: {1}"
    },
    {
      "pattern": "{0} {1} | {2} rooms | tap Edit to update",
      "localized": "{0} {1} | {2} कमरे | अद्यतन करने के लिए संपादित करें टैप करें"
    },
    {
      "pattern": "{0} active · live broadcast to every user",
      "localized": "{0} सक्रिय · प्रत्येक उपयोगकर्ता के लिए सीधा प्रसारण"
    },
    {
      "pattern": "{0} active tenant(s) · full details, dues and direct contact",
      "localized": "{0} सक्रिय किरायेदार · पूर्ण विवरण, बकाया राशि और सीधा संपर्क"
    },
    {
      "pattern": "{0} approved. Login is active and their notification has been sent.",
      "localized": "{0} स्वीकृत. लॉगिन सक्रिय है और उनकी अधिसूचना भेज दी गई है।"
    },
    {
      "pattern": "{0} archived · feedback & contact details",
      "localized": "{0} संग्रहीत · प्रतिक्रिया और संपर्क विवरण"
    },
    {
      "pattern": "{0} Fine: {1}{2}",
      "localized": "{0} ठीक है: {1}{2}"
    },
    {
      "pattern": "{0} new photo(s) - Add More",
      "localized": "{0} नई फ़ोटो - और जोड़ें"
    },
    {
      "pattern": "{0} open tickets pending action",
      "localized": "{0} खुले टिकट, कार्रवाई लंबित"
    },
    {
      "pattern": "{0} pending final authority decision",
      "localized": "{0} अंतिम प्राधिकारी निर्णय लंबित है"
    },
    {
      "pattern": "{0} pending KYC verifications",
      "localized": "{0} केवाईसी सत्यापन लंबित"
    },
    {
      "pattern": "{0} received a live notification.",
      "localized": "{0} को एक लाइव सूचना प्राप्त हुई."
    },
    {
      "pattern": "{0} Registration: {1}",
      "localized": "{0} पंजीकरण: {1}"
    },
    {
      "pattern": "{0} unread · updates arrive live",
      "localized": "{0} अपठित · अपडेट लाइव आते हैं"
    },
    {
      "pattern": "{0} was verified ({1}) and is waiting for your final approval.",
      "localized": "{0} सत्यापित किया गया ({1}) और आपकी अंतिम स्वीकृति की प्रतीक्षा कर रहा है।"
    },
    {
      "pattern": "{0}: {1} — please review before approval.",
      "localized": "{0}: {1} — कृपया अनुमोदन से पहले समीक्षा करें।"
    },
    {
      "pattern": "{0}: empty secure link",
      "localized": "{0}: खाली सुरक्षित लिंक"
    },
    {
      "pattern": "{0}'s registration was rejected and the reason was sent to them.",
      "localized": "{0} का पंजीकरण अस्वीकार कर दिया गया और कारण उन्हें भेज दिया गया।"
    },
    {
      "pattern": "→ Out {0}",
      "localized": "→ बाहर {0}"
    },
    {
      "pattern": "ACTIVE ({0} chars)",
      "localized": "सक्रिय ({0} वर्ण)"
    },
    {
      "pattern": "All ({0})",
      "localized": "सभी ({0})"
    },
    {
      "pattern": "Approving will PERMANENTLY delete {0}’s",
      "localized": "अनुमोदन करने से {0} स्थायी रूप से हट जाएगा"
    },
    {
      "pattern": "at {0}",
      "localized": "{0} पर"
    },
    {
      "pattern": "Bed {0}",
      "localized": "बिस्तर {0}"
    },
    {
      "pattern": "Bed {0} Occupied",
      "localized": "बिस्तर {0} पर कब्ज़ा"
    },
    {
      "pattern": "Collected by Warden ({0})",
      "localized": "वार्डन द्वारा एकत्रित ({0})"
    },
    {
      "pattern": "for {0}",
      "localized": "{0} के लिए"
    },
    {
      "pattern": "Forced {0} mode — saved for your account",
      "localized": "जबरन {0} मोड - आपके खाते के लिए सहेजा गया"
    },
    {
      "pattern": "Generated {0} monthly invoices for {1}. Duplicates were safely skipped.",
      "localized": "{1} के लिए {0} मासिक चालान जेनरेट किया गया। डुप्लिकेट को सुरक्षित रूप से छोड़ दिया गया।"
    },
    {
      "pattern": "Hello! You have been invited as a Warden for AVTAR SINGH PG. Tap this link to install the app and sign in with the credentials provided by the owner: {0} If you forget your password, use \"Forgot password\" on the login screen — a recovery link will be emailed to you. Regards, AVTAR Singh PG Management",
      "localized": "नमस्ते! आपको अवतार सिंह पीजी के वार्डन के रूप में आमंत्रित किया गया है। ऐप इंस्टॉल करने के लिए इस लिंक को टैप करें और मालिक द्वारा प्रदान किए गए क्रेडेंशियल के साथ साइन इन करें: {0} यदि आप अपना पासवर्ड भूल जाते हैं, तो लॉगिन स्क्रीन पर \"पासवर्ड भूल गए\" का उपयोग करें - एक पुनर्प्राप्ति लिंक आपको ईमेल किया जाएगा। सादर, अवतार सिंह पीजी मैनेजमेंट"
    },
    {
      "pattern": "In {0}",
      "localized": "{0} में"
    },
    {
      "pattern": "Loading {0}...",
      "localized": "लोड हो रहा है {0}..."
    },
    {
      "pattern": "Mark all as read ({0})",
      "localized": "सभी को पठित के रूप में चिह्नित करें ({0})"
    },
    {
      "pattern": "marked {0}",
      "localized": "{0} चिह्नित"
    },
    {
      "pattern": "Marked not present for {0}. The owner and warden were notified live.",
      "localized": "{0} के लिए मौजूद नहीं के रूप में चिह्नित किया गया. मालिक और वार्डन को लाइव सूचित किया गया।"
    },
    {
      "pattern": "Marked present for {0}. The owner and warden were notified live.",
      "localized": "{0} के लिए चिह्नित उपहार. मालिक और वार्डन को लाइव सूचित किया गया।"
    },
    {
      "pattern": "No {0} Published",
      "localized": "नहीं {0} प्रकाशित"
    },
    {
      "pattern": "on {0}",
      "localized": "{0} पर"
    },
    {
      "pattern": "Owner reason: {0}. Contact the PG office to correct your details.",
      "localized": "स्वामी का कारण: {0}. अपना विवरण ठीक करने के लिए पीजी कार्यालय से संपर्क करें।"
    },
    {
      "pattern": "Paying for {0}",
      "localized": "{0} के लिए भुगतान"
    },
    {
      "pattern": "Payment recorded successfully! Receipt #{0} Your PDF receipt will open next — save or share it for your records.",
      "localized": "भुगतान सफलतापूर्वक दर्ज किया गया! रसीद #{0} आपकी पीडीएफ रसीद आगे खुलेगी - इसे अपने रिकॉर्ड के लिए सहेजें या साझा करें।"
    },
    {
      "pattern": "Please review your warden dashboard for {0}. Contact the owner if anything needs attention.",
      "localized": "कृपया {0} के लिए अपने वार्डन डैशबोर्ड की समीक्षा करें। अगर किसी चीज़ पर ध्यान देने की ज़रूरत हो तो मालिक से संपर्क करें।"
    },
    {
      "pattern": "Rent for {0}",
      "localized": "{0} के लिए किराया"
    },
    {
      "pattern": "Rent receipt {0}",
      "localized": "किराये की रसीद {0}"
    },
    {
      "pattern": "Requested for {0} · awaiting approval",
      "localized": "{0} के लिए अनुरोध · अनुमोदन की प्रतीक्षा में"
    },
    {
      "pattern": "Resend in {0}s",
      "localized": "{0}s में पुनः भेजें"
    },
    {
      "pattern": "Room {0}",
      "localized": "कमरा {0}"
    },
    {
      "pattern": "Tenant: {0} Category: {1} Phone: {2}",
      "localized": "किरायेदार: {0} श्रेणी: {1} फ़ोन: {2}"
    },
    {
      "pattern": "Theme: {0} · Tap ☀️ / 🌙 to change",
      "localized": "थीम: {0} · बदलने के लिए ☀️ / 🌙 टैप करें"
    },
    {
      "pattern": "Today {0} · {1} present · {2} active alert(s)",
      "localized": "आज {0} · {1} वर्तमान · {2} सक्रिय अलर्ट"
    },
    {
      "pattern": "Today {0} · live alerts to all users",
      "localized": "आज {0} · सभी उपयोगकर्ताओं के लिए लाइव अलर्ट"
    },
    {
      "pattern": "Total Outstanding: {0}",
      "localized": "कुल बकाया: {0}"
    },
    {
      "pattern": "Verified by warden ({0}) — awaiting owner approval",
      "localized": "वार्डन द्वारा सत्यापित ({0}) - मालिक की मंजूरी की प्रतीक्षा है"
    },
    {
      "pattern": "Warden added and invited. They can sign in with {0}.",
      "localized": "वार्डन ने जोड़ा और आमंत्रित किया। वे {0} से साइन इन कर सकते हैं."
    },
    {
      "pattern": "Warden concern: {0}",
      "localized": "वार्डन की चिंता: {0}"
    },
    {
      "pattern": "Your notice is now visible to tenants in {0}.",
      "localized": "आपका नोटिस अब {0} के किरायेदारों को दिखाई देगा।"
    },
    {
      "pattern": "Your rent of ₹{0} is due on {1}. Please pay before the due date.",
      "localized": "आपका ₹{0} किराया {1} को देय है। कृपया नियत तिथि से पहले भुगतान करें."
    },
    {
      "pattern": "Your rent will now be due on the {0} every month.",
      "localized": "आपका किराया अब हर महीने {0} को देय होगा।"
    },
    {
      "pattern": "Your request \"{0}\" was approved.",
      "localized": "आपका अनुरोध \"{0}\" स्वीकृत हो गया."
    },
    {
      "pattern": "Your request \"{0}\" was rejected. Reason: {1}",
      "localized": "आपका अनुरोध \"{0}\" अस्वीकार कर दिया गया। कारण: {1}"
    }
  ],
  "pa": [
    {
      "pattern": "· Bed {0}",
      "localized": "· ਬਿਸਤਰਾ {0}"
    },
    {
      "pattern": "· decided {0}",
      "localized": "· ਫੈਸਲਾ ਕੀਤਾ {0}"
    },
    {
      "pattern": "· Ref: {0}",
      "localized": "· ਹਵਾਲਾ: {0}"
    },
    {
      "pattern": "· Room {0}",
      "localized": "· ਕਮਰਾ {0}"
    },
    {
      "pattern": "{0} · ID: {1}",
      "localized": "{0} · ID: {1}"
    },
    {
      "pattern": "{0} · Roll: {1}",
      "localized": "{0} · ਰੋਲ: {1}"
    },
    {
      "pattern": "{0} {1} | {2} rooms | tap Edit to update",
      "localized": "{0} {1} | {2} ਕਮਰੇ | ਅੱਪਡੇਟ ਕਰਨ ਲਈ ਸੰਪਾਦਨ 'ਤੇ ਟੈਪ ਕਰੋ"
    },
    {
      "pattern": "{0} active · live broadcast to every user",
      "localized": "{0} ਕਿਰਿਆਸ਼ੀਲ · ਹਰੇਕ ਉਪਭੋਗਤਾ ਲਈ ਲਾਈਵ ਪ੍ਰਸਾਰਣ"
    },
    {
      "pattern": "{0} active tenant(s) · full details, dues and direct contact",
      "localized": "{0} ਕਿਰਿਆਸ਼ੀਲ ਕਿਰਾਏਦਾਰ · ਪੂਰੇ ਵੇਰਵੇ, ਬਕਾਇਆ ਅਤੇ ਸਿੱਧਾ ਸੰਪਰਕ"
    },
    {
      "pattern": "{0} approved. Login is active and their notification has been sent.",
      "localized": "{0} ਨੂੰ ਮਨਜ਼ੂਰੀ ਦਿੱਤੀ ਗਈ। ਲੌਗਇਨ ਕਿਰਿਆਸ਼ੀਲ ਹੈ ਅਤੇ ਉਹਨਾਂ ਦੀ ਸੂਚਨਾ ਭੇਜ ਦਿੱਤੀ ਗਈ ਹੈ।"
    },
    {
      "pattern": "{0} archived · feedback & contact details",
      "localized": "{0} ਪੁਰਾਲੇਖ · ਫੀਡਬੈਕ ਅਤੇ ਸੰਪਰਕ ਵੇਰਵੇ"
    },
    {
      "pattern": "{0} Fine: {1}{2}",
      "localized": "{0} ਵਧੀਆ: {1}{2}"
    },
    {
      "pattern": "{0} new photo(s) - Add More",
      "localized": "{0} ਨਵੀਂਆਂ ਫੋਟੋਆਂ - ਹੋਰ ਸ਼ਾਮਲ ਕਰੋ"
    },
    {
      "pattern": "{0} open tickets pending action",
      "localized": "{0} ਓਪਨ ਟਿਕਟਾਂ ਬਕਾਇਆ ਕਾਰਵਾਈ"
    },
    {
      "pattern": "{0} pending final authority decision",
      "localized": "{0} ਅੰਤਮ ਅਥਾਰਟੀ ਫੈਸਲੇ ਲਈ ਲੰਬਿਤ"
    },
    {
      "pattern": "{0} pending KYC verifications",
      "localized": "{0} ਲੰਬਿਤ KYC ਪੁਸ਼ਟੀਕਰਨ"
    },
    {
      "pattern": "{0} received a live notification.",
      "localized": "{0} ਨੂੰ ਇੱਕ ਲਾਈਵ ਸੂਚਨਾ ਪ੍ਰਾਪਤ ਹੋਈ।"
    },
    {
      "pattern": "{0} Registration: {1}",
      "localized": "{0} ਰਜਿਸਟਰੇਸ਼ਨ: {1}"
    },
    {
      "pattern": "{0} unread · updates arrive live",
      "localized": "{0} ਨਾ-ਪੜ੍ਹੇ · ਅੱਪਡੇਟ ਲਾਈਵ ਆਉਂਦੇ ਹਨ"
    },
    {
      "pattern": "{0} was verified ({1}) and is waiting for your final approval.",
      "localized": "{0} ਦੀ ਪੁਸ਼ਟੀ ਕੀਤੀ ਗਈ ਸੀ ({1}) ਅਤੇ ਤੁਹਾਡੀ ਅੰਤਿਮ ਮਨਜ਼ੂਰੀ ਦੀ ਉਡੀਕ ਕਰ ਰਿਹਾ ਹੈ।"
    },
    {
      "pattern": "{0}: {1} — please review before approval.",
      "localized": "{0}: {1} — ਕਿਰਪਾ ਕਰਕੇ ਮਨਜ਼ੂਰੀ ਤੋਂ ਪਹਿਲਾਂ ਸਮੀਖਿਆ ਕਰੋ।"
    },
    {
      "pattern": "{0}: empty secure link",
      "localized": "{0}: ਖਾਲੀ ਸੁਰੱਖਿਅਤ ਲਿੰਕ"
    },
    {
      "pattern": "{0}'s registration was rejected and the reason was sent to them.",
      "localized": "{0} ਦੀ ਰਜਿਸਟ੍ਰੇਸ਼ਨ ਰੱਦ ਕਰ ਦਿੱਤੀ ਗਈ ਸੀ ਅਤੇ ਕਾਰਨ ਉਨ੍ਹਾਂ ਨੂੰ ਭੇਜ ਦਿੱਤਾ ਗਿਆ ਸੀ।"
    },
    {
      "pattern": "→ Out {0}",
      "localized": "→ ਬਾਹਰ {0}"
    },
    {
      "pattern": "ACTIVE ({0} chars)",
      "localized": "ਕਿਰਿਆਸ਼ੀਲ ({0} ਅੱਖਰ)"
    },
    {
      "pattern": "All ({0})",
      "localized": "ਸਾਰੇ ({0})"
    },
    {
      "pattern": "Approving will PERMANENTLY delete {0}’s",
      "localized": "ਮਨਜ਼ੂਰੀ ਦੇਣ ਨਾਲ {0} ਨੂੰ ਸਥਾਈ ਤੌਰ 'ਤੇ ਮਿਟਾ ਦਿੱਤਾ ਜਾਵੇਗਾ"
    },
    {
      "pattern": "at {0}",
      "localized": "{0} 'ਤੇ"
    },
    {
      "pattern": "Bed {0}",
      "localized": "ਬਿਸਤਰਾ {0}"
    },
    {
      "pattern": "Bed {0} Occupied",
      "localized": "ਬੈੱਡ {0} ਕਬਜੇ ਵਿੱਚ ਹੈ"
    },
    {
      "pattern": "Collected by Warden ({0})",
      "localized": "ਵਾਰਡਨ ({0}) ਦੁਆਰਾ ਇਕੱਤਰ ਕੀਤਾ ਗਿਆ"
    },
    {
      "pattern": "for {0}",
      "localized": "{0} ਲਈ"
    },
    {
      "pattern": "Forced {0} mode — saved for your account",
      "localized": "ਜ਼ਬਰਦਸਤੀ {0} ਮੋਡ — ਤੁਹਾਡੇ ਖਾਤੇ ਲਈ ਸੁਰੱਖਿਅਤ ਕੀਤਾ ਗਿਆ"
    },
    {
      "pattern": "Generated {0} monthly invoices for {1}. Duplicates were safely skipped.",
      "localized": "{1} ਲਈ {0} ਮਹੀਨਾਵਾਰ ਇਨਵੌਇਸ ਤਿਆਰ ਕੀਤੇ ਗਏ। ਡੁਪਲੀਕੇਟ ਸੁਰੱਖਿਅਤ ਢੰਗ ਨਾਲ ਛੱਡ ਦਿੱਤੇ ਗਏ ਸਨ।"
    },
    {
      "pattern": "Hello! You have been invited as a Warden for AVTAR SINGH PG. Tap this link to install the app and sign in with the credentials provided by the owner: {0} If you forget your password, use \"Forgot password\" on the login screen — a recovery link will be emailed to you. Regards, AVTAR Singh PG Management",
      "localized": "ਸਤ ਸ੍ਰੀ ਅਕਾਲ! ਤੁਹਾਨੂੰ ਅਵਤਾਰ ਸਿੰਘ ਪੀਜੀ ਲਈ ਵਾਰਡਨ ਵਜੋਂ ਬੁਲਾਇਆ ਗਿਆ ਹੈ। ਐਪ ਨੂੰ ਸਥਾਪਿਤ ਕਰਨ ਲਈ ਇਸ ਲਿੰਕ 'ਤੇ ਟੈਪ ਕਰੋ ਅਤੇ ਮਾਲਕ ਦੁਆਰਾ ਪ੍ਰਦਾਨ ਕੀਤੇ ਪ੍ਰਮਾਣ ਪੱਤਰਾਂ ਨਾਲ ਸਾਈਨ ਇਨ ਕਰੋ: {0} ਜੇਕਰ ਤੁਸੀਂ ਆਪਣਾ ਪਾਸਵਰਡ ਭੁੱਲ ਜਾਂਦੇ ਹੋ, ਤਾਂ ਲੌਗਇਨ ਸਕ੍ਰੀਨ 'ਤੇ \"ਪਾਸਵਰਡ ਭੁੱਲ ਗਏ\" ਦੀ ਵਰਤੋਂ ਕਰੋ — ਤੁਹਾਨੂੰ ਇੱਕ ਰਿਕਵਰੀ ਲਿੰਕ ਈਮੇਲ ਕੀਤਾ ਜਾਵੇਗਾ। ਸਤਿਕਾਰਯੋਗ ਅਵਤਾਰ ਸਿੰਘ ਪੀ.ਜੀ"
    },
    {
      "pattern": "In {0}",
      "localized": "{0} ਵਿੱਚ"
    },
    {
      "pattern": "Loading {0}...",
      "localized": "{0} ਨੂੰ ਲੋਡ ਕੀਤਾ ਜਾ ਰਿਹਾ ਹੈ..."
    },
    {
      "pattern": "Mark all as read ({0})",
      "localized": "ਸਭ ਨੂੰ ਪੜ੍ਹੇ ਵਜੋਂ ਚਿੰਨ੍ਹਿਤ ਕਰੋ ({0})"
    },
    {
      "pattern": "marked {0}",
      "localized": "ਚਿੰਨ੍ਹਿਤ {0}"
    },
    {
      "pattern": "Marked not present for {0}. The owner and warden were notified live.",
      "localized": "{0} ਲਈ ਮੌਜੂਦ ਨਹੀਂ ਵਜੋਂ ਚਿੰਨ੍ਹਿਤ ਕੀਤਾ ਗਿਆ। ਮਾਲਕ ਅਤੇ ਵਾਰਡਨ ਨੂੰ ਲਾਈਵ ਸੂਚਿਤ ਕੀਤਾ ਗਿਆ।"
    },
    {
      "pattern": "Marked present for {0}. The owner and warden were notified live.",
      "localized": "{0} ਲਈ ਮੌਜੂਦ ਵਜੋਂ ਚਿੰਨ੍ਹਿਤ ਕੀਤਾ ਗਿਆ। ਮਾਲਕ ਅਤੇ ਵਾਰਡਨ ਨੂੰ ਲਾਈਵ ਸੂਚਿਤ ਕੀਤਾ ਗਿਆ।"
    },
    {
      "pattern": "No {0} Published",
      "localized": "ਕੋਈ {0} ਪ੍ਰਕਾਸ਼ਿਤ ਨਹੀਂ ਹੋਇਆ"
    },
    {
      "pattern": "on {0}",
      "localized": "{0} ਨੂੰ"
    },
    {
      "pattern": "Owner reason: {0}. Contact the PG office to correct your details.",
      "localized": "ਮਾਲਕ ਕਾਰਨ: {0}। ਆਪਣੇ ਵੇਰਵਿਆਂ ਨੂੰ ਠੀਕ ਕਰਨ ਲਈ ਪੀਜੀ ਦਫ਼ਤਰ ਨਾਲ ਸੰਪਰਕ ਕਰੋ।"
    },
    {
      "pattern": "Paying for {0}",
      "localized": "{0} ਲਈ ਭੁਗਤਾਨ ਕਰਨਾ"
    },
    {
      "pattern": "Payment recorded successfully! Receipt #{0} Your PDF receipt will open next — save or share it for your records.",
      "localized": "ਭੁਗਤਾਨ ਸਫਲਤਾਪੂਰਵਕ ਰਿਕਾਰਡ ਕੀਤਾ ਗਿਆ! ਰਸੀਦ #{0} ਤੁਹਾਡੀ PDF ਰਸੀਦ ਅੱਗੇ ਖੁੱਲ੍ਹੇਗੀ — ਇਸਨੂੰ ਆਪਣੇ ਰਿਕਾਰਡਾਂ ਲਈ ਸੁਰੱਖਿਅਤ ਕਰੋ ਜਾਂ ਸਾਂਝਾ ਕਰੋ।"
    },
    {
      "pattern": "Please review your warden dashboard for {0}. Contact the owner if anything needs attention.",
      "localized": "ਕਿਰਪਾ ਕਰਕੇ {0} ਲਈ ਆਪਣੇ ਵਾਰਡਨ ਡੈਸ਼ਬੋਰਡ ਦੀ ਸਮੀਖਿਆ ਕਰੋ। ਜੇਕਰ ਕਿਸੇ ਚੀਜ਼ ਵੱਲ ਧਿਆਨ ਦੇਣ ਦੀ ਲੋੜ ਹੈ ਤਾਂ ਮਾਲਕ ਨਾਲ ਸੰਪਰਕ ਕਰੋ।"
    },
    {
      "pattern": "Rent for {0}",
      "localized": "{0} ਲਈ ਕਿਰਾਏ 'ਤੇ"
    },
    {
      "pattern": "Rent receipt {0}",
      "localized": "ਕਿਰਾਏ ਦੀ ਰਸੀਦ {0}"
    },
    {
      "pattern": "Requested for {0} · awaiting approval",
      "localized": "{0} ਲਈ ਬੇਨਤੀ ਕੀਤੀ ਗਈ · ਮਨਜ਼ੂਰੀ ਦੀ ਉਡੀਕ ਕੀਤੀ ਜਾ ਰਹੀ ਹੈ"
    },
    {
      "pattern": "Resend in {0}s",
      "localized": "{0}s ਵਿੱਚ ਮੁੜ ਭੇਜੋ"
    },
    {
      "pattern": "Room {0}",
      "localized": "ਕਮਰਾ {0}"
    },
    {
      "pattern": "Tenant: {0} Category: {1} Phone: {2}",
      "localized": "ਕਿਰਾਏਦਾਰ: {0} ਸ਼੍ਰੇਣੀ: {1} ਫ਼ੋਨ: {2}"
    },
    {
      "pattern": "Theme: {0} · Tap ☀️ / 🌙 to change",
      "localized": "ਥੀਮ: {0} · ਬਦਲਣ ਲਈ ☀️ / 🌙 'ਤੇ ਟੈਪ ਕਰੋ"
    },
    {
      "pattern": "Today {0} · {1} present · {2} active alert(s)",
      "localized": "ਅੱਜ {0} · {1} ਮੌਜੂਦ · {2} ਸਰਗਰਮ ਚੇਤਾਵਨੀ(ਆਂ)"
    },
    {
      "pattern": "Today {0} · live alerts to all users",
      "localized": "ਅੱਜ {0} · ਸਾਰੇ ਉਪਭੋਗਤਾਵਾਂ ਲਈ ਲਾਈਵ ਚੇਤਾਵਨੀਆਂ"
    },
    {
      "pattern": "Total Outstanding: {0}",
      "localized": "ਕੁੱਲ ਬਕਾਇਆ: {0}"
    },
    {
      "pattern": "Verified by warden ({0}) — awaiting owner approval",
      "localized": "ਵਾਰਡਨ ({0}) ਦੁਆਰਾ ਪ੍ਰਮਾਣਿਤ — ਮਾਲਕ ਦੀ ਮਨਜ਼ੂਰੀ ਦੀ ਉਡੀਕ ਕਰ ਰਿਹਾ ਹੈ"
    },
    {
      "pattern": "Warden added and invited. They can sign in with {0}.",
      "localized": "ਵਾਰਡਨ ਨੂੰ ਸ਼ਾਮਲ ਕੀਤਾ ਅਤੇ ਸੱਦਾ ਦਿੱਤਾ। ਉਹ {0} ਨਾਲ ਸਾਈਨ ਇਨ ਕਰ ਸਕਦੇ ਹਨ।"
    },
    {
      "pattern": "Warden concern: {0}",
      "localized": "ਵਾਰਡਨ ਚਿੰਤਾ: {0}"
    },
    {
      "pattern": "Your notice is now visible to tenants in {0}.",
      "localized": "ਤੁਹਾਡਾ ਨੋਟਿਸ ਹੁਣ {0} ਵਿੱਚ ਕਿਰਾਏਦਾਰਾਂ ਨੂੰ ਦਿਖਾਈ ਦੇ ਰਿਹਾ ਹੈ।"
    },
    {
      "pattern": "Your rent of ₹{0} is due on {1}. Please pay before the due date.",
      "localized": "ਤੁਹਾਡਾ ₹{0} ਦਾ ਕਿਰਾਇਆ {1} ਨੂੰ ਬਕਾਇਆ ਹੈ। ਕਿਰਪਾ ਕਰਕੇ ਨਿਯਤ ਮਿਤੀ ਤੋਂ ਪਹਿਲਾਂ ਭੁਗਤਾਨ ਕਰੋ।"
    },
    {
      "pattern": "Your rent will now be due on the {0} every month.",
      "localized": "ਤੁਹਾਡਾ ਕਿਰਾਇਆ ਹੁਣ ਹਰ ਮਹੀਨੇ {0} ਨੂੰ ਬਕਾਇਆ ਹੋਵੇਗਾ।"
    },
    {
      "pattern": "Your request \"{0}\" was approved.",
      "localized": "ਤੁਹਾਡੀ ਬੇਨਤੀ \"{0}\" ਨੂੰ ਮਨਜ਼ੂਰੀ ਦਿੱਤੀ ਗਈ ਸੀ।"
    },
    {
      "pattern": "Your request \"{0}\" was rejected. Reason: {1}",
      "localized": "ਤੁਹਾਡੀ ਬੇਨਤੀ \"{0}\" ਨੂੰ ਅਸਵੀਕਾਰ ਕੀਤਾ ਗਿਆ ਸੀ। ਕਾਰਨ: {1}"
    }
  ],
  "mr": [
    {
      "pattern": "· Bed {0}",
      "localized": "· बेड {0}"
    },
    {
      "pattern": "· decided {0}",
      "localized": "· ठरवले {0}"
    },
    {
      "pattern": "· Ref: {0}",
      "localized": "· संदर्भ: {0}"
    },
    {
      "pattern": "· Room {0}",
      "localized": "· खोली {0}"
    },
    {
      "pattern": "{0} · ID: {1}",
      "localized": "{0} · ID: {1}"
    },
    {
      "pattern": "{0} · Roll: {1}",
      "localized": "{0} · रोल: {1}"
    },
    {
      "pattern": "{0} {1} | {2} rooms | tap Edit to update",
      "localized": "{0} {1} | {2} खोल्या | अपडेट करण्यासाठी संपादित करा वर टॅप करा"
    },
    {
      "pattern": "{0} active · live broadcast to every user",
      "localized": "{0} सक्रिय · प्रत्येक वापरकर्त्यासाठी थेट प्रसारण"
    },
    {
      "pattern": "{0} active tenant(s) · full details, dues and direct contact",
      "localized": "{0} सक्रिय भाडेकरू · संपूर्ण तपशील, देय रक्कम आणि थेट संपर्क"
    },
    {
      "pattern": "{0} approved. Login is active and their notification has been sent.",
      "localized": "{0} मंजूर. लॉगिन सक्रिय आहे आणि त्यांची सूचना पाठविली गेली आहे."
    },
    {
      "pattern": "{0} archived · feedback & contact details",
      "localized": "{0} संग्रहित · अभिप्राय आणि संपर्क तपशील"
    },
    {
      "pattern": "{0} Fine: {1}{2}",
      "localized": "{0} ठीक: {1}{2}"
    },
    {
      "pattern": "{0} new photo(s) - Add More",
      "localized": "{0} नवीन फोटो(ले) - आणखी जोडा"
    },
    {
      "pattern": "{0} open tickets pending action",
      "localized": "{0} तिकिटे उघडणे बाकी आहे"
    },
    {
      "pattern": "{0} pending final authority decision",
      "localized": "{0} अंतिम प्राधिकरण निर्णय प्रलंबित"
    },
    {
      "pattern": "{0} pending KYC verifications",
      "localized": "{0} केवायसी पडताळणी प्रलंबित"
    },
    {
      "pattern": "{0} received a live notification.",
      "localized": "{0} ला थेट सूचना प्राप्त झाली."
    },
    {
      "pattern": "{0} Registration: {1}",
      "localized": "{0} नोंदणी: {1}"
    },
    {
      "pattern": "{0} unread · updates arrive live",
      "localized": "{0} न वाचलेले · अपडेट थेट येतात"
    },
    {
      "pattern": "{0} was verified ({1}) and is waiting for your final approval.",
      "localized": "{0} सत्यापित केले गेले ({1}) आणि आपल्या अंतिम मंजुरीची प्रतीक्षा करीत आहे."
    },
    {
      "pattern": "{0}: {1} — please review before approval.",
      "localized": "{0}: {1} — कृपया मंजुरीपूर्वी पुनरावलोकन करा."
    },
    {
      "pattern": "{0}: empty secure link",
      "localized": "{0}: रिक्त सुरक्षित दुवा"
    },
    {
      "pattern": "{0}'s registration was rejected and the reason was sent to them.",
      "localized": "{0} ची नोंदणी नाकारली गेली आणि कारण त्यांना पाठवले गेले."
    },
    {
      "pattern": "→ Out {0}",
      "localized": "→ बाहेर {0}"
    },
    {
      "pattern": "ACTIVE ({0} chars)",
      "localized": "सक्रिय ({0} वर्ण)"
    },
    {
      "pattern": "All ({0})",
      "localized": "सर्व ({0})"
    },
    {
      "pattern": "Approving will PERMANENTLY delete {0}’s",
      "localized": "मंजूर केल्याने {0} कायमचे हटवले जातील"
    },
    {
      "pattern": "at {0}",
      "localized": "{0} वाजता"
    },
    {
      "pattern": "Bed {0}",
      "localized": "बेड {0}"
    },
    {
      "pattern": "Bed {0} Occupied",
      "localized": "बेड {0} व्यापलेले"
    },
    {
      "pattern": "Collected by Warden ({0})",
      "localized": "वॉर्डन ({0}) द्वारे संकलित"
    },
    {
      "pattern": "for {0}",
      "localized": "{0} साठी"
    },
    {
      "pattern": "Forced {0} mode — saved for your account",
      "localized": "सक्तीचा {0} मोड — तुमच्या खात्यासाठी सेव्ह केला"
    },
    {
      "pattern": "Generated {0} monthly invoices for {1}. Duplicates were safely skipped.",
      "localized": "{1} साठी {0} मासिक चलन व्युत्पन्न केले. डुप्लिकेट सुरक्षितपणे वगळण्यात आले."
    },
    {
      "pattern": "Hello! You have been invited as a Warden for AVTAR SINGH PG. Tap this link to install the app and sign in with the credentials provided by the owner: {0} If you forget your password, use \"Forgot password\" on the login screen — a recovery link will be emailed to you. Regards, AVTAR Singh PG Management",
      "localized": "नमस्कार! तुम्हाला अवतार सिंग पीजीसाठी वॉर्डन म्हणून आमंत्रित करण्यात आले आहे. ॲप स्थापित करण्यासाठी या लिंकवर टॅप करा आणि मालकाने प्रदान केलेल्या क्रेडेन्शियल्ससह साइन इन करा: {0} तुम्ही तुमचा पासवर्ड विसरल्यास, लॉगिन स्क्रीनवर \"पासवर्ड विसरला\" वापरा — तुम्हाला एक पुनर्प्राप्ती लिंक ईमेल केली जाईल. विनम्र, अवतार सिंग पीजी व्यवस्थापन"
    },
    {
      "pattern": "In {0}",
      "localized": "{0} मध्ये"
    },
    {
      "pattern": "Loading {0}...",
      "localized": "{0} लोड करत आहे..."
    },
    {
      "pattern": "Mark all as read ({0})",
      "localized": "सर्व वाचलेले म्हणून चिन्हांकित करा ({0})"
    },
    {
      "pattern": "marked {0}",
      "localized": "चिन्हांकित {0}"
    },
    {
      "pattern": "Marked not present for {0}. The owner and warden were notified live.",
      "localized": "{0} साठी उपस्थित नसल्याची खूण केली. मालक आणि वॉर्डन यांना थेट सूचित करण्यात आले."
    },
    {
      "pattern": "Marked present for {0}. The owner and warden were notified live.",
      "localized": "{0} साठी उपस्थित म्हणून चिन्हांकित केले. मालक आणि वॉर्डन यांना थेट सूचित करण्यात आले."
    },
    {
      "pattern": "No {0} Published",
      "localized": "नाही {0} प्रकाशित"
    },
    {
      "pattern": "on {0}",
      "localized": "{0} रोजी"
    },
    {
      "pattern": "Owner reason: {0}. Contact the PG office to correct your details.",
      "localized": "मालकाचे कारण: {0}. तुमचे तपशील दुरुस्त करण्यासाठी PG कार्यालयाशी संपर्क साधा."
    },
    {
      "pattern": "Paying for {0}",
      "localized": "{0} साठी पैसे देत आहे"
    },
    {
      "pattern": "Payment recorded successfully! Receipt #{0} Your PDF receipt will open next — save or share it for your records.",
      "localized": "पेमेंट यशस्वीरित्या रेकॉर्ड केले! पावती #{0} तुमची PDF पावती पुढे उघडेल — ती तुमच्या रेकॉर्डसाठी जतन करा किंवा शेअर करा."
    },
    {
      "pattern": "Please review your warden dashboard for {0}. Contact the owner if anything needs attention.",
      "localized": "कृपया {0} साठी तुमच्या वॉर्डन डॅशबोर्डचे पुनरावलोकन करा. काही लक्ष हवे असल्यास मालकाशी संपर्क साधा."
    },
    {
      "pattern": "Rent for {0}",
      "localized": "{0} साठी भाड्याने"
    },
    {
      "pattern": "Rent receipt {0}",
      "localized": "भाड्याची पावती {0}"
    },
    {
      "pattern": "Requested for {0} · awaiting approval",
      "localized": "{0} साठी विनंती केली · मंजुरीची प्रतीक्षा करत आहे"
    },
    {
      "pattern": "Resend in {0}s",
      "localized": "{0}s मध्ये पुन्हा पाठवा"
    },
    {
      "pattern": "Room {0}",
      "localized": "खोली {0}"
    },
    {
      "pattern": "Tenant: {0} Category: {1} Phone: {2}",
      "localized": "भाडेकरू: {0} श्रेणी: {1} फोन: {2}"
    },
    {
      "pattern": "Theme: {0} · Tap ☀️ / 🌙 to change",
      "localized": "थीम: {0} · बदलण्यासाठी ☀️ / 🌙 वर टॅप करा"
    },
    {
      "pattern": "Today {0} · {1} present · {2} active alert(s)",
      "localized": "आज {0} · {1} उपस्थित · {2} सक्रिय सूचना"
    },
    {
      "pattern": "Today {0} · live alerts to all users",
      "localized": "आज {0} · सर्व वापरकर्त्यांसाठी थेट सूचना"
    },
    {
      "pattern": "Total Outstanding: {0}",
      "localized": "एकूण थकबाकी: {0}"
    },
    {
      "pattern": "Verified by warden ({0}) — awaiting owner approval",
      "localized": "वॉर्डन ({0}) द्वारे सत्यापित — मालकाच्या मंजुरीची प्रतीक्षा करत आहे"
    },
    {
      "pattern": "Warden added and invited. They can sign in with {0}.",
      "localized": "वॉर्डन जोडले आणि आमंत्रित केले. ते {0} सह साइन इन करू शकतात."
    },
    {
      "pattern": "Warden concern: {0}",
      "localized": "वॉर्डन चिंता: {0}"
    },
    {
      "pattern": "Your notice is now visible to tenants in {0}.",
      "localized": "तुमची सूचना आता {0} मधील भाडेकरूंसाठी दृश्यमान आहे."
    },
    {
      "pattern": "Your rent of ₹{0} is due on {1}. Please pay before the due date.",
      "localized": "तुमचे ₹{0} भाडे {1} रोजी देय आहे. कृपया देय तारखेपूर्वी पैसे द्या."
    },
    {
      "pattern": "Your rent will now be due on the {0} every month.",
      "localized": "तुमचे भाडे आता दर महिन्याला {0} रोजी देय असेल."
    },
    {
      "pattern": "Your request \"{0}\" was approved.",
      "localized": "तुमची विनंती \"{0}\" मंजूर झाली."
    },
    {
      "pattern": "Your request \"{0}\" was rejected. Reason: {1}",
      "localized": "तुमची विनंती \"{0}\" नाकारली गेली. कारण: {1}"
    }
  ],
  "hr": [
    {
      "pattern": "· Bed {0}",
      "localized": "· बिस्तर {0}"
    },
    {
      "pattern": "· decided {0}",
      "localized": "· निर्णय लिया गया {0}"
    },
    {
      "pattern": "· Ref: {0}",
      "localized": "· संदर्भ: {0}"
    },
    {
      "pattern": "· Room {0}",
      "localized": "· कमरा {0}"
    },
    {
      "pattern": "{0} · ID: {1}",
      "localized": "{0} · आईडी: {1}"
    },
    {
      "pattern": "{0} · Roll: {1}",
      "localized": "{0} · रोल: {1}"
    },
    {
      "pattern": "{0} {1} | {2} rooms | tap Edit to update",
      "localized": "{0} {1} | {2} कमरे | अद्यतन करने के लिए संपादित करें टैप करें"
    },
    {
      "pattern": "{0} active · live broadcast to every user",
      "localized": "{0} सक्रिय · प्रत्येक उपयोगकर्ता के लिए सीधा प्रसारण"
    },
    {
      "pattern": "{0} active tenant(s) · full details, dues and direct contact",
      "localized": "{0} सक्रिय किरायेदार · पूर्ण विवरण, बकाया राशि और सीधा संपर्क"
    },
    {
      "pattern": "{0} approved. Login is active and their notification has been sent.",
      "localized": "{0} स्वीकृत. लॉगिन सक्रिय है और उनकी अधिसूचना भेज दी गई है।"
    },
    {
      "pattern": "{0} archived · feedback & contact details",
      "localized": "{0} संग्रहीत · प्रतिक्रिया और संपर्क विवरण"
    },
    {
      "pattern": "{0} Fine: {1}{2}",
      "localized": "{0} ठीक है: {1}{2}"
    },
    {
      "pattern": "{0} new photo(s) - Add More",
      "localized": "{0} नई फ़ोटो - और जोड़ें"
    },
    {
      "pattern": "{0} open tickets pending action",
      "localized": "{0} खुले टिकट, कार्रवाई लंबित"
    },
    {
      "pattern": "{0} pending final authority decision",
      "localized": "{0} अंतिम प्राधिकारी निर्णय लंबित है"
    },
    {
      "pattern": "{0} pending KYC verifications",
      "localized": "{0} केवाईसी सत्यापन लंबित"
    },
    {
      "pattern": "{0} received a live notification.",
      "localized": "{0} को एक लाइव सूचना प्राप्त हुई."
    },
    {
      "pattern": "{0} Registration: {1}",
      "localized": "{0} पंजीकरण: {1}"
    },
    {
      "pattern": "{0} unread · updates arrive live",
      "localized": "{0} अपठित · अपडेट लाइव आते हैं"
    },
    {
      "pattern": "{0} was verified ({1}) and is waiting for your final approval.",
      "localized": "{0} सत्यापित किया गया ({1}) और आपकी अंतिम स्वीकृति की प्रतीक्षा कर रहा है।"
    },
    {
      "pattern": "{0}: {1} — please review before approval.",
      "localized": "{0}: {1} — कृपया अनुमोदन से पहले समीक्षा करें।"
    },
    {
      "pattern": "{0}: empty secure link",
      "localized": "{0}: खाली सुरक्षित लिंक"
    },
    {
      "pattern": "{0}'s registration was rejected and the reason was sent to them.",
      "localized": "{0} का पंजीकरण अस्वीकार कर दिया गया और कारण उन्हें भेज दिया गया।"
    },
    {
      "pattern": "→ Out {0}",
      "localized": "→ बाहर {0}"
    },
    {
      "pattern": "ACTIVE ({0} chars)",
      "localized": "सक्रिय ({0} वर्ण)"
    },
    {
      "pattern": "All ({0})",
      "localized": "सभी ({0})"
    },
    {
      "pattern": "Approving will PERMANENTLY delete {0}’s",
      "localized": "अनुमोदन करने से {0} स्थायी रूप से हट जाएगा"
    },
    {
      "pattern": "at {0}",
      "localized": "{0} पर"
    },
    {
      "pattern": "Bed {0}",
      "localized": "बिस्तर {0}"
    },
    {
      "pattern": "Bed {0} Occupied",
      "localized": "बिस्तर {0} पर कब्ज़ा"
    },
    {
      "pattern": "Collected by Warden ({0})",
      "localized": "वार्डन द्वारा एकत्रित ({0})"
    },
    {
      "pattern": "for {0}",
      "localized": "{0} के लिए"
    },
    {
      "pattern": "Forced {0} mode — saved for your account",
      "localized": "जबरन {0} मोड - आपके खाते के लिए सहेजा गया"
    },
    {
      "pattern": "Generated {0} monthly invoices for {1}. Duplicates were safely skipped.",
      "localized": "{1} के लिए {0} मासिक चालान जेनरेट किया गया। डुप्लिकेट को सुरक्षित रूप से छोड़ दिया गया।"
    },
    {
      "pattern": "Hello! You have been invited as a Warden for AVTAR SINGH PG. Tap this link to install the app and sign in with the credentials provided by the owner: {0} If you forget your password, use \"Forgot password\" on the login screen — a recovery link will be emailed to you. Regards, AVTAR Singh PG Management",
      "localized": "नमस्ते! आपको अवतार सिंह पीजी के वार्डन के रूप में आमंत्रित किया गया है। ऐप इंस्टॉल करने के लिए इस लिंक को टैप करें और मालिक द्वारा प्रदान किए गए क्रेडेंशियल के साथ साइन इन करें: {0} यदि आप अपना पासवर्ड भूल जाते हैं, तो लॉगिन स्क्रीन पर \"पासवर्ड भूल गए\" का उपयोग करें - एक पुनर्प्राप्ति लिंक आपको ईमेल किया जाएगा। सादर, अवतार सिंह पीजी मैनेजमेंट"
    },
    {
      "pattern": "In {0}",
      "localized": "{0} में"
    },
    {
      "pattern": "Loading {0}...",
      "localized": "लोड हो रहा है {0}..."
    },
    {
      "pattern": "Mark all as read ({0})",
      "localized": "सभी को पठित के रूप में चिह्नित करें ({0})"
    },
    {
      "pattern": "marked {0}",
      "localized": "{0} चिह्नित"
    },
    {
      "pattern": "Marked not present for {0}. The owner and warden were notified live.",
      "localized": "{0} के लिए मौजूद नहीं के रूप में चिह्नित किया गया. मालिक और वार्डन को लाइव सूचित किया गया।"
    },
    {
      "pattern": "Marked present for {0}. The owner and warden were notified live.",
      "localized": "{0} के लिए चिह्नित उपहार. मालिक और वार्डन को लाइव सूचित किया गया।"
    },
    {
      "pattern": "No {0} Published",
      "localized": "नहीं {0} प्रकाशित"
    },
    {
      "pattern": "on {0}",
      "localized": "{0} पर"
    },
    {
      "pattern": "Owner reason: {0}. Contact the PG office to correct your details.",
      "localized": "स्वामी का कारण: {0}. अपना विवरण ठीक करने के लिए पीजी कार्यालय से संपर्क करें।"
    },
    {
      "pattern": "Paying for {0}",
      "localized": "{0} के लिए भुगतान"
    },
    {
      "pattern": "Payment recorded successfully! Receipt #{0} Your PDF receipt will open next — save or share it for your records.",
      "localized": "भुगतान सफलतापूर्वक दर्ज किया गया! रसीद #{0} आपकी पीडीएफ रसीद आगे खुलेगी - इसे अपने रिकॉर्ड के लिए सहेजें या साझा करें।"
    },
    {
      "pattern": "Please review your warden dashboard for {0}. Contact the owner if anything needs attention.",
      "localized": "कृपया {0} के लिए अपने वार्डन डैशबोर्ड की समीक्षा करें। अगर किसी चीज़ पर ध्यान देने की ज़रूरत हो तो मालिक से संपर्क करें।"
    },
    {
      "pattern": "Rent for {0}",
      "localized": "{0} के लिए किराया"
    },
    {
      "pattern": "Rent receipt {0}",
      "localized": "किराये की रसीद {0}"
    },
    {
      "pattern": "Requested for {0} · awaiting approval",
      "localized": "{0} के लिए अनुरोध · अनुमोदन की प्रतीक्षा में"
    },
    {
      "pattern": "Resend in {0}s",
      "localized": "{0}s में पुनः भेजें"
    },
    {
      "pattern": "Room {0}",
      "localized": "कमरा {0}"
    },
    {
      "pattern": "Tenant: {0} Category: {1} Phone: {2}",
      "localized": "किरायेदार: {0} श्रेणी: {1} फ़ोन: {2}"
    },
    {
      "pattern": "Theme: {0} · Tap ☀️ / 🌙 to change",
      "localized": "थीम: {0} · बदलने के लिए ☀️ / 🌙 टैप करें"
    },
    {
      "pattern": "Today {0} · {1} present · {2} active alert(s)",
      "localized": "आज {0} · {1} वर्तमान · {2} सक्रिय अलर्ट"
    },
    {
      "pattern": "Today {0} · live alerts to all users",
      "localized": "आज {0} · सभी उपयोगकर्ताओं के लिए लाइव अलर्ट"
    },
    {
      "pattern": "Total Outstanding: {0}",
      "localized": "कुल बकाया: {0}"
    },
    {
      "pattern": "Verified by warden ({0}) — awaiting owner approval",
      "localized": "वार्डन द्वारा सत्यापित ({0}) - मालिक की मंजूरी की प्रतीक्षा है"
    },
    {
      "pattern": "Warden added and invited. They can sign in with {0}.",
      "localized": "वार्डन ने जोड़ा और आमंत्रित किया। वे {0} से साइन इन कर सकते हैं."
    },
    {
      "pattern": "Warden concern: {0}",
      "localized": "वार्डन की चिंता: {0}"
    },
    {
      "pattern": "Your notice is now visible to tenants in {0}.",
      "localized": "आपका नोटिस अब {0} के किरायेदारों को दिखाई देगा।"
    },
    {
      "pattern": "Your rent of ₹{0} is due on {1}. Please pay before the due date.",
      "localized": "आपका ₹{0} किराया {1} को देय है। कृपया नियत तिथि से पहले भुगतान करें."
    },
    {
      "pattern": "Your rent will now be due on the {0} every month.",
      "localized": "आपका किराया अब हर महीने {0} को देय होगा।"
    },
    {
      "pattern": "Your request \"{0}\" was approved.",
      "localized": "आपका अनुरोध \"{0}\" स्वीकृत हो गया."
    },
    {
      "pattern": "Your request \"{0}\" was rejected. Reason: {1}",
      "localized": "आपका अनुरोध \"{0}\" अस्वीकार कर दिया गया। कारण: {1}"
    }
  ]
};
