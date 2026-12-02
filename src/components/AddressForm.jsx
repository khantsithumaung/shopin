// Thai shipping address fields, shared by checkout and the profile page.
export const EMPTY_ADDRESS = { name: "", phone: "", line1: "", district: "", province: "", postcode: "" };

// Older profiles stored the address as one string.
export const toAddress = (a, fallbackName = "", fallbackPhone = "") =>
  typeof a === "string"
    ? { ...EMPTY_ADDRESS, name: fallbackName, phone: fallbackPhone, line1: a }
    : { ...EMPTY_ADDRESS, name: fallbackName, phone: fallbackPhone, ...(a || {}) };

export function addressError(a) {
  if (!a.name.trim()) return "Enter the recipient's full name.";
  if (!/^0[2-9]\d{7,8}$/.test(a.phone.replace(/\D/g, ""))) return "Enter a Thai phone number, e.g. 081 234 5678.";
  if (!a.line1.trim()) return "Enter the house number and street.";
  if (!a.district.trim()) return "Enter the district (เขต/อำเภอ).";
  if (!a.province.trim()) return "Enter the province.";
  if (!/^\d{5}$/.test(a.postcode.trim())) return "Postcode must be 5 digits.";
  return "";
}

export const formatAddress = (a) =>
  [a.line1, a.district, a.province, a.postcode].filter(Boolean).join(", ");

export default function AddressForm({ value, onChange }) {
  const set = (k) => (e) => onChange({ ...value, [k]: e.target.value });
  return (
    <div className="addr">
      <label>Full name<input value={value.name} onChange={set("name")} autoComplete="shipping name" required /></label>
      <label>Phone<input value={value.phone} onChange={set("phone")} autoComplete="shipping tel" inputMode="tel" placeholder="08x xxx xxxx" required /></label>
      <label className="span2">House no., building, street<input value={value.line1} onChange={set("line1")} autoComplete="shipping street-address" required /></label>
      <label>District<input value={value.district} onChange={set("district")} autoComplete="shipping address-level3" required /></label>
      <label>Province<input value={value.province} onChange={set("province")} autoComplete="shipping address-level1" list="th-provinces" required /></label>
      <label>Postcode<input value={value.postcode} onChange={set("postcode")} autoComplete="shipping postal-code" inputMode="numeric" maxLength={5} required /></label>
      <datalist id="th-provinces">
        {["Bangkok", "Nonthaburi", "Pathum Thani", "Samut Prakan", "Chiang Mai", "Chiang Rai", "Chon Buri", "Phuket", "Khon Kaen", "Nakhon Ratchasima", "Udon Thani", "Songkhla", "Surat Thani", "Nakhon Pathom", "Rayong", "Ayutthaya", "Ubon Ratchathani", "Pattani"].map((p) => <option key={p} value={p} />)}
      </datalist>
    </div>
  );
}
