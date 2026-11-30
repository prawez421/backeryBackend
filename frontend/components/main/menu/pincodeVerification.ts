const VERIFIED_PINCODE_KEY = "alibros-verified-pincode";

export function getVerifiedPincode(): string | null {
    if (typeof window === "undefined") return null;

    const pincode = window.localStorage.getItem(VERIFIED_PINCODE_KEY);
    return pincode && /^\d{6}$/.test(pincode) ? pincode : null;
}

export function rememberVerifiedPincode(pincode: string) {
    window.localStorage.setItem(VERIFIED_PINCODE_KEY, pincode);
}

export function clearVerifiedPincode() {
    window.localStorage.removeItem(VERIFIED_PINCODE_KEY);
}
