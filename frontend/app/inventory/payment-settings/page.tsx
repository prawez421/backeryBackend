"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { ImagePlus, LoaderCircle, QrCode, Save } from "lucide-react";
import { toast } from "sonner";

import axiosInstance from "@/app/api/axiosInstance";
import { STORAGE_URL } from "@/app/api/BaseUrls";
import ProjectApiList from "@/app/api/ProjectApiList";

type PaymentSettingsResponse = {
  data?: {
    merchant_name?: string;
    upi_id?: string;
    qr_image?: string | null;
  };
};

function resolveImageUrl(url: string | null | undefined): string {
  if (!url) return "";
  if (/^https?:\/\//i.test(url)) return url;

  const imagePath = url.replace(/^\/?storage\/?/, "").replace(/^\/+/, "");
  return `${STORAGE_URL}/${imagePath}`;
}

export default function PaymentSettingsPage() {
  const [merchantName, setMerchantName] = useState("ALIBROS Bakery");
  const [upiId, setUpiId] = useState("");
  const [qrImageUrl, setQrImageUrl] = useState("");
  const [qrImageFile, setQrImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;

    const loadSettings = async () => {
      try {
        const response = await axiosInstance.get<PaymentSettingsResponse>(
          ProjectApiList.paymentSettings
        );
        if (!active) return;

        const settings = response.data?.data;
        setMerchantName(settings?.merchant_name || "ALIBROS Bakery");
        setUpiId(settings?.upi_id || "");
        setQrImageUrl(resolveImageUrl(settings?.qr_image));
      } catch (error) {
        console.error("Payment settings load failed:", error);
        toast.error("Payment settings load nahi ho sakin.");
      } finally {
        if (active) setLoading(false);
      }
    };

    loadSettings();

    return () => {
      active = false;
    };
  }, []);

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;

    const formData = new FormData();
    formData.append("merchant_name", merchantName.trim());
    formData.append("upi_id", upiId.trim());
    if (qrImageFile) formData.append("qr_image", qrImageFile);

    try {
      setSaving(true);
      const response = await axiosInstance.post<PaymentSettingsResponse>(
        ProjectApiList.paymentSettings,
        formData
      );
      setQrImageUrl(resolveImageUrl(response.data?.data?.qr_image));
      setQrImageFile(null);
      setPreviewUrl("");
      toast.success("Payment settings save ho gayi.");
    } catch (error) {
      console.error("Payment settings save failed:", error);
      toast.error("Payment settings save nahi ho sakin.");
    } finally {
      setSaving(false);
    }
  };

  const imageToShow = previewUrl || qrImageUrl;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header>
        <p className="text-sm font-semibold uppercase tracking-wide text-orange-600">
          Inventory Settings
        </p>
        <h1 className="mt-1 text-3xl font-bold text-gray-900">Payment Settings</h1>
        <p className="mt-2 text-sm text-gray-600">
          Checkout page par dikhne wala UPI account aur QR image yahan manage karein.
        </p>
      </header>

      <form
        onSubmit={handleSave}
        className="rounded-2xl border border-orange-100 bg-white p-5 shadow-sm sm:p-8"
      >
        {loading ? (
          <div className="flex items-center gap-2 py-12 text-sm text-gray-500">
            <LoaderCircle className="h-5 w-5 animate-spin" />
            Payment settings load ho rahi hain...
          </div>
        ) : (
          <>
            <div className="grid gap-5 sm:grid-cols-2">
              <label className="space-y-2 text-sm font-medium text-gray-700">
                Merchant / Account Name
                <input
                  required
                  maxLength={150}
                  value={merchantName}
                  onChange={(event) => setMerchantName(event.target.value)}
                  placeholder="ALIBROS Bakery"
                  className="w-full rounded-xl border border-gray-200 px-4 py-3 outline-none transition focus:border-orange-400 focus:ring-2 focus:ring-orange-100"
                />
              </label>

              <label className="space-y-2 text-sm font-medium text-gray-700">
                UPI ID
                <input
                  required
                  maxLength={120}
                  value={upiId}
                  onChange={(event) => setUpiId(event.target.value)}
                  placeholder="merchant@upi"
                  className="w-full rounded-xl border border-gray-200 px-4 py-3 outline-none transition focus:border-orange-400 focus:ring-2 focus:ring-orange-100"
                />
              </label>
            </div>

            <div className="mt-7 grid gap-6 md:grid-cols-[minmax(0,1fr)_240px]">
              <div>
                <label
                  htmlFor="payment-qr"
                  className="mb-2 block text-sm font-medium text-gray-700"
                >
                  QR Image
                </label>
                <label
                  htmlFor="payment-qr"
                  className="flex min-h-44 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-orange-200 bg-orange-50/50 px-5 py-8 text-center transition hover:border-orange-400"
                >
                  <ImagePlus className="mb-3 h-8 w-8 text-orange-500" />
                  <span className="font-semibold text-gray-800">
                    {qrImageFile ? qrImageFile.name : "Choose QR image"}
                  </span>
                  <span className="mt-1 text-xs text-gray-500">
                    PNG, JPG, JPEG, or WEBP; maximum 2 MB
                  </span>
                  <input
                    id="payment-qr"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="sr-only"
                    onChange={(event) => {
                      const file = event.target.files?.[0] || null;
                      if (file && file.size > 2 * 1024 * 1024) {
                        toast.error("QR image 2 MB se chhoti honi chahiye.");
                        event.target.value = "";
                        return;
                      }
                      setQrImageFile(file);
                      if (!file) {
                        setPreviewUrl("");
                        return;
                      }

                      const reader = new FileReader();
                      reader.onload = () => {
                        setPreviewUrl(typeof reader.result === "string" ? reader.result : "");
                      };
                      reader.readAsDataURL(file);
                    }}
                  />
                </label>
                <p className="mt-2 text-xs text-gray-500">
                  Nayi image select nahi karenge to pehle wali QR image rahegi.
                </p>
              </div>

              <div className="flex flex-col items-center justify-center rounded-xl border border-gray-100 bg-gray-50 p-4">
                <div className="mb-3 flex items-center gap-2 self-start text-sm font-medium text-gray-700">
                  <QrCode className="h-4 w-4 text-orange-600" />
                  QR Preview
                </div>
                {imageToShow ? (
                  <Image
                    src={imageToShow}
                    alt="UPI payment QR code"
                    width={200}
                    height={200}
                    unoptimized
                    className="aspect-square w-full max-w-[200px] rounded-lg bg-white object-contain p-2"
                  />
                ) : (
                  <div className="flex aspect-square w-full max-w-[200px] items-center justify-center rounded-lg border border-dashed border-gray-300 bg-white text-center text-xs text-gray-400">
                    QR image upload karein
                  </div>
                )}
              </div>
            </div>

            <div className="mt-8 flex justify-end border-t border-gray-100 pt-5">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-orange-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saving ? (
                  <LoaderCircle className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                {saving ? "Saving..." : "Save Payment Settings"}
              </button>
            </div>
          </>
        )}
      </form>
    </div>
  );
}
