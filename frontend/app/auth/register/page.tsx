"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import axios from "axios";
import { toast } from "sonner";

import axiosInstance, {
  saveToken,
  saveUser,
} from "@/app/api/axiosInstance";
import ProjectApiList from "@/app/api/ProjectApiList";

type RegisterResponse = {
  access_token?: string;
  user?: unknown;
};

type RegisterErrorResponse = {
  errors?: Record<string, string[]>;
  message?: string;
};

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;

    if (password.length < 6) {
      toast.error("Password must be at least 6 characters.");
      return;
    }

    if (password !== confirmPassword) {
      toast.error("Passwords do not match.");
      return;
    }

    setSaving(true);
    try {
      const response = await axiosInstance.post<RegisterResponse>(
        ProjectApiList.register,
        {
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim(),
          password,
        }
      );

      const token = response.data?.access_token;
      const user = response.data?.user;
      if (!token || !user) {
        throw new Error("Registration response is missing account details.");
      }

      saveToken(token);
      saveUser(user);
      window.dispatchEvent(new Event("auth-updated"));
      toast.success("Account created successfully.");
      router.replace("/menu");
    } catch (error: unknown) {
      console.error("Registration failed:", error);

      const data = axios.isAxiosError<RegisterErrorResponse>(error)
        ? error.response?.data
        : undefined;
      const firstValidationError = data?.errors
        ? Object.values(data.errors).flat()[0]
        : undefined;

      toast.error(
        firstValidationError ||
          data?.message ||
          (error instanceof Error
            ? error.message
            : "Could not create your account. Please try again.")
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#fff8f3] px-4 py-10">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-xl">
        <div className="mb-6 text-center">
          <Link
            href="/"
            className="text-3xl font-bold tracking-tight text-[#8b4513]"
          >
            Cake House
          </Link>
          <p className="mt-2 text-sm text-gray-500">
            Create an account to order your favourites.
          </p>
        </div>

        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Create account</h1>
          <p className="mt-1 text-sm text-gray-500">
            Enter your details to get started.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="name"
              className="mb-2 block text-sm font-medium text-gray-700"
            >
              Full name
            </label>
            <input
              id="name"
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Enter your full name"
              autoComplete="name"
              maxLength={255}
              required
              disabled={saving}
              className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm outline-none transition focus:border-[#8b4513] focus:ring-2 focus:ring-[#8b4513]/20 disabled:bg-gray-100"
            />
          </div>

          <div>
            <label
              htmlFor="email"
              className="mb-2 block text-sm font-medium text-gray-700"
            >
              Email address
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              maxLength={255}
              required
              disabled={saving}
              className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm outline-none transition focus:border-[#8b4513] focus:ring-2 focus:ring-[#8b4513]/20 disabled:bg-gray-100"
            />
          </div>

          <div>
            <label
              htmlFor="phone"
              className="mb-2 block text-sm font-medium text-gray-700"
            >
              Phone number
            </label>
            <input
              id="phone"
              type="tel"
              inputMode="numeric"
              value={phone}
              onChange={(event) =>
                setPhone(event.target.value.replace(/\D/g, "").slice(0, 20))
              }
              placeholder="Enter your phone number"
              autoComplete="tel"
              maxLength={20}
              required
              disabled={saving}
              className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm outline-none transition focus:border-[#8b4513] focus:ring-2 focus:ring-[#8b4513]/20 disabled:bg-gray-100"
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="mb-2 block text-sm font-medium text-gray-700"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="At least 6 characters"
                autoComplete="new-password"
                minLength={6}
                required
                disabled={saving}
                className="w-full rounded-lg border border-gray-300 px-4 py-3 pr-16 text-sm outline-none transition focus:border-[#8b4513] focus:ring-2 focus:ring-[#8b4513]/20 disabled:bg-gray-100"
              />
              <button
                type="button"
                onClick={() => setShowPassword((previous) => !previous)}
                disabled={saving}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-sm font-medium text-[#8b4513]"
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="confirm-password"
              className="mb-2 block text-sm font-medium text-gray-700"
            >
              Confirm password
            </label>
            <input
              id="confirm-password"
              type={showPassword ? "text" : "password"}
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              placeholder="Re-enter your password"
              autoComplete="new-password"
              minLength={6}
              required
              disabled={saving}
              className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm outline-none transition focus:border-[#8b4513] focus:ring-2 focus:ring-[#8b4513]/20 disabled:bg-gray-100"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-lg bg-[#8b4513] px-4 py-3 font-semibold text-white transition hover:bg-[#6f3610] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? "Creating account..." : "Create account"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-gray-600">
          Already have an account?{" "}
          <Link
            href="/auth/login"
            className="font-semibold text-[#8b4513] hover:underline"
          >
            Login
          </Link>
        </p>

        <div className="mt-5 text-center">
          <Link
            href="/"
            className="text-sm text-gray-500 hover:text-[#8b4513]"
          >
            ← Back to Home
          </Link>
        </div>
      </div>
    </main>
  );
}