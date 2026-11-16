// Detects the classic flat-rental scam patterns: landlord "abroad", money
// before the viewing, payment services that cannot be reversed.
const PATTERNS = [
  /western\s*union/i, /money\s*gram/i, /\bwise\b.*transfer/i, /paypal\s*(friends|freunde)/i,
  /gift\s*card|gutschein\s*code|steam\s*card|paysafe/i, /bitcoin|\bcrypto|krypto/i,
  /(deposit|kaution|anzahlung|miete).{0,40}(before|vorab|im voraus|in advance|first)/i,
  /(before|vorab|im voraus|in advance).{0,40}(deposit|kaution|anzahlung|pay|zahl|überweis)/i,
  /(i am|i'm|ich bin|currently|derzeit|zurzeit).{0,30}(abroad|overseas|im ausland|in (london|nigeria|dubai|the uk|england))/i,
  /keys?.{0,30}(by|per|via) (post|mail|dhl|courier)|schlüssel.{0,30}(per post|zuschicken|schicken)/i,
  /airbnb.{0,40}(pay|zahl|book|buch)/i,
  /(passport|reisepass|ausweis).{0,30}(copy|kopie|scan|photo|foto)/i, /(copy|kopie|scan|photo|foto).{0,30}(passport|reisepass|ausweis)/i,
];

export function looksLikeScam(text) {
  return PATTERNS.some((p) => p.test(String(text || '')));
}
