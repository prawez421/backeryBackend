
const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL as string;
const storageUrl = process.env.NEXT_PUBLIC_STORAGE_URL?.trim();

if (!BASE_URL) {
  throw new Error("NEXT_PUBLIC_BASE_URL is not defined");
}

if (!storageUrl) {
  throw new Error("NEXT_PUBLIC_STORAGE_URL is not defined");
}

export const STORAGE_URL = storageUrl.replace(/\/+$/, "");

export default BASE_URL;
