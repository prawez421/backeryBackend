"use client";

import { useEffect, useState } from "react";
import axios from "axios";
import {
  Building2,
  KeyRound,
  LoaderCircle,
  Mail,
  Phone,
  Save,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";

import axiosInstance from "@/app/api/axiosInstance";
import ProjectApiList from "@/app/api/ProjectApiList";

type InventoryProfile = {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  role: string;
  branch_code: string | null;
  branch: {
    branch_name: string;
    branch_code: string;
    city?: string | null;
    phone?: string | null;
    email?: string | null;
  } | null;
};

type ProfileResponse = {
  data?: InventoryProfile;
};

function getErrorMessage(error: unknown, fallback: string) {
  if (!axios.isAxiosError(error)) return fallback;
  const data = error.response?.data as
    | { message?: string; errors?: Record<string, string[]> }
    | undefined;
  const validationMessage = data?.errors
    ? Object.values(data.errors)[0]?.[0]
    : undefined;
  return validationMessage || data?.message || fallback;
}

export default function InventorySettingsPage() {
  const [profile, setProfile] = useState<InventoryProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  useEffect(() => {
    let active = true;

    axiosInstance
      .get<ProfileResponse>(ProjectApiList.accountProfile)
      .then((response) => {
        if (!active || !response.data.data) return;
        const user = response.data.data;
        setProfile(user);
        setName(user.name || "");
        setEmail(user.email || "");
        setPhone(user.phone || "");
      })
      .catch((error: unknown) => {
        if (!active) return;
        console.error("Inventory profile load failed:", error);
        toast.error(getErrorMessage(error, "User details load nahi ho paye."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleProfileSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (savingProfile) return;

    try {
      setSavingProfile(true);
      const response = await axiosInstance.put<ProfileResponse>(
        ProjectApiList.accountProfile,
        { name: name.trim(), email: email.trim(), phone: phone.trim() || null }
      );
      if (profile && response.data.data) {
        setProfile({ ...profile, ...response.data.data });
      }
      toast.success("User details update ho gaye.");
    } catch (error: unknown) {
      console.error("Inventory profile update failed:", error);
      toast.error(getErrorMessage(error, "User details update nahi ho paye."));
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordChange = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (changingPassword) return;

    if (newPassword.length < 8) {
      toast.error("Naya password kam se kam 8 characters ka hona chahiye.");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Naya password aur confirmation match nahi karte.");
      return;
    }

    try {
      setChangingPassword(true);
      await axiosInstance.put(ProjectApiList.accountPassword, {
        current_password: currentPassword,
        password: newPassword,
        password_confirmation: confirmPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast.success("Password successfully change ho gaya.");
    } catch (error: unknown) {
      console.error("Inventory password change failed:", error);
      toast.error(getErrorMessage(error, "Password change nahi ho paya."));
    } finally {
      setChangingPassword(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#f7f5f2] px-4 py-6 sm:px-6 lg:px-8 lg:py-9">
      <div className="mx-auto max-w-[1120px]">
        <header className="relative mb-7 overflow-hidden rounded-3xl bg-gradient-to-br from-[#4a1f25] via-[#702530] to-[#9a1e2f] px-6 py-7 text-white shadow-lg shadow-[#6f2430]/10 sm:px-8 sm:py-9">
          <div className="pointer-events-none absolute -right-10 -top-20 h-64 w-64 rounded-full border-[34px] border-white/[0.06]" />
          <div className="relative flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-white/15">
              <UserRound size={25} />
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[2px] text-rose-100/80">
                Account preferences
              </p>
              <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
                Inventory User Settings
              </h1>
              <p className="mt-1 text-sm text-rose-100/75">
                Update your account details and password.
              </p>
            </div>
          </div>
        </header>

        {loading ? (
          <div className="flex items-center justify-center gap-2 rounded-2xl border border-[#e9e3de] bg-white py-20 text-sm text-[#89736c]">
            <LoaderCircle size={18} className="animate-spin" />
            Loading user details...
          </div>
        ) : !profile ? (
          <div className="rounded-2xl border border-red-100 bg-white px-5 py-14 text-center text-sm text-red-700">
            User details load nahi ho paye. Page refresh karke phir try karein.
          </div>
        ) : (
          <>
            <section className="mb-6 grid gap-5 lg:grid-cols-[0.8fr_1.2fr]">
              <div className="rounded-2xl border border-[#e9e3de] bg-white p-6 shadow-sm">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#f7ece9] text-[#8d2736]">
                  <UserRound size={25} />
                </div>
                <h2 className="mt-4 text-xl font-bold text-[#30211d]">{profile.name}</h2>
                <p className="mt-1 break-all text-sm text-[#89736c]">{profile.email}</p>
                <span className="mt-4 inline-flex rounded-full bg-[#f7ece9] px-3 py-1 text-xs font-bold capitalize text-[#8d2736]">
                  {profile.role}
                </span>

                <div className="mt-6 border-t border-[#eee8e3] pt-5">
                  <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#89736c]">
                    <Building2 size={15} />
                    Assigned branch
                  </p>
                  {profile.branch ? (
                    <div className="mt-3 rounded-xl bg-[#fcfbfa] p-4">
                      <p className="font-semibold text-[#30211d]">{profile.branch.branch_name}</p>
                      <p className="mt-1 text-xs text-[#89736c]">
                        Branch code: {profile.branch.branch_code}
                      </p>
                      {profile.branch.city && (
                        <p className="mt-1 text-xs text-[#89736c]">{profile.branch.city}</p>
                      )}
                    </div>
                  ) : (
                    <p className="mt-3 rounded-xl bg-[#fcfbfa] p-4 text-sm text-[#89736c]">
                      No branch assigned
                    </p>
                  )}
                </div>
              </div>

              <form
                onSubmit={handleProfileSave}
                className="rounded-2xl border border-[#e9e3de] bg-white p-5 shadow-sm sm:p-7"
              >
                <div className="mb-5">
                  <h2 className="text-lg font-bold text-[#30211d]">User Details</h2>
                  <p className="mt-1 text-xs text-[#89736c]">
                    Update the name and contact details for your inventory account.
                  </p>
                </div>

                <div className="space-y-4">
                  <label className="block text-sm font-semibold text-[#493630]">
                    Full name
                    <span className="relative mt-1.5 block">
                      <UserRound size={16} className="absolute left-3.5 top-3.5 text-[#a6958f]" />
                      <input
                        required
                        maxLength={255}
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                        className="w-full rounded-xl border border-[#e8e1dc] bg-[#fcfbfa] py-3 pl-10 pr-3 text-sm font-normal text-[#30211d] outline-none focus:border-[#9a1e2f] focus:bg-white"
                      />
                    </span>
                  </label>

                  <label className="block text-sm font-semibold text-[#493630]">
                    Email address
                    <span className="relative mt-1.5 block">
                      <Mail size={16} className="absolute left-3.5 top-3.5 text-[#a6958f]" />
                      <input
                        required
                        type="email"
                        maxLength={255}
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        className="w-full rounded-xl border border-[#e8e1dc] bg-[#fcfbfa] py-3 pl-10 pr-3 text-sm font-normal text-[#30211d] outline-none focus:border-[#9a1e2f] focus:bg-white"
                      />
                    </span>
                  </label>

                  <label className="block text-sm font-semibold text-[#493630]">
                    Phone number
                    <span className="relative mt-1.5 block">
                      <Phone size={16} className="absolute left-3.5 top-3.5 text-[#a6958f]" />
                      <input
                        type="tel"
                        maxLength={20}
                        value={phone}
                        onChange={(event) => setPhone(event.target.value)}
                        className="w-full rounded-xl border border-[#e8e1dc] bg-[#fcfbfa] py-3 pl-10 pr-3 text-sm font-normal text-[#30211d] outline-none focus:border-[#9a1e2f] focus:bg-white"
                      />
                    </span>
                  </label>
                </div>

                <div className="mt-6 flex justify-end">
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#8d2736] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#70202d] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {savingProfile ? <LoaderCircle size={16} className="animate-spin" /> : <Save size={16} />}
                    {savingProfile ? "Saving..." : "Save details"}
                  </button>
                </div>
              </form>
            </section>

            <section className="rounded-2xl border border-[#e9e3de] bg-white p-5 shadow-sm sm:p-7">
              <div className="mb-5 flex items-start gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                  <KeyRound size={19} />
                </span>
                <div>
                  <h2 className="text-lg font-bold text-[#30211d]">Change Password</h2>
                  <p className="mt-1 text-xs text-[#89736c]">
                    Enter your current password to set a new one.
                  </p>
                </div>
              </div>

              <form onSubmit={handlePasswordChange}>
                <div className="grid gap-4 md:grid-cols-3">
                  <PasswordInput
                    label="Current password"
                    value={currentPassword}
                    onChange={setCurrentPassword}
                    autoComplete="current-password"
                  />
                  <PasswordInput
                    label="New password"
                    value={newPassword}
                    onChange={setNewPassword}
                    autoComplete="new-password"
                  />
                  <PasswordInput
                    label="Confirm new password"
                    value={confirmPassword}
                    onChange={setConfirmPassword}
                    autoComplete="new-password"
                  />
                </div>

                <div className="mt-5 flex flex-col justify-between gap-3 border-t border-[#eee8e3] pt-5 sm:flex-row sm:items-center">
                  <p className="flex items-center gap-2 text-xs text-[#89736c]">
                    <ShieldCheck size={15} className="text-emerald-700" />
                    Use at least 8 characters for your new password.
                  </p>
                  <button
                    type="submit"
                    disabled={changingPassword || !currentPassword || !newPassword || !confirmPassword}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#d9c9c3] bg-white px-5 py-3 text-sm font-semibold text-[#702530] transition hover:bg-[#fff9f7] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {changingPassword ? <LoaderCircle size={16} className="animate-spin" /> : <KeyRound size={16} />}
                    {changingPassword ? "Changing..." : "Update password"}
                  </button>
                </div>
              </form>
            </section>
          </>
        )}
      </div>
    </main>
  );
}

function PasswordInput({
  label,
  value,
  onChange,
  autoComplete,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
}) {
  return (
    <label className="block text-sm font-semibold text-[#493630]">
      {label}
      <input
        required
        type="password"
        autoComplete={autoComplete}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1.5 w-full rounded-xl border border-[#e8e1dc] bg-[#fcfbfa] px-3.5 py-3 text-sm font-normal text-[#30211d] outline-none focus:border-[#9a1e2f] focus:bg-white"
      />
    </label>
  );
}
