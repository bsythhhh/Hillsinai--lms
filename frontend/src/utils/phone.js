/**
 * Formats any phone input to always start with "+91 " followed by up to 10 digits.
 */
export function formatIndianPhoneInput(raw = "") {
  let digits = String(raw).replace(/\D/g, "");
  if (digits.startsWith("91") && digits.length > 2) {
    digits = digits.slice(2);
  } else if (digits === "9" || digits === "91") {
    // Allow clearing back to "+91 " cleanly
    if (String(raw).trim().startsWith("+91")) {
      digits = "";
    }
  }
  digits = digits.slice(0, 10);
  return `+91 ${digits}`;
}

export function isValidIndianPhone(val = "") {
  return /^\+91\s?\d{10}$/.test(String(val).trim());
}

export function getIndianPhoneError(val = "", required = true) {
  const trimmed = String(val || "").trim();
  if (!trimmed || trimmed === "+91") {
    return required ? "Please enter a valid 10-digit Indian phone number starting with +91." : "";
  }
  if (!isValidIndianPhone(trimmed)) {
    return "Phone number must start with +91 and contain exactly 10 digits.";
  }
  return "";
}
