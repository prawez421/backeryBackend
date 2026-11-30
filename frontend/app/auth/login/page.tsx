
"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import axiosInstance, {
  saveToken,
  saveUser,
} from "@/app/api/axiosInstance";

import ProjectApiList from "@/app/api/ProjectApiList";

function getRedirectPath(): string | null {
  const redirect = new URLSearchParams(window.location.search).get("redirect");
  if (
    !redirect ||
    !redirect.startsWith("/") ||
    redirect.startsWith("//") ||
    redirect.includes("\\")
  ) {
    return null;
  }

  return redirect;
}

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!email.trim() || !password.trim()) {
      toast.error("Please enter your email and password.");
      return;
    }

    if (loading) return;

    setLoading(true);

    try {
      const response = await axiosInstance.post(
        ProjectApiList.login,
        {
          email: email.trim(),
          password,
          remember: rememberMe,
        }
      );

      const token =
        response.data.access_token ?? response.data.token;

      const user = response.data.user;

      if (!token) {
        toast.error("The login response did not include an authentication token.");
        return;
      }

      if (!user) {
        toast.error("The login response did not include user data.");
        return;
      }

      // Save authentication token
      saveToken(token);

      // Save logged-in user details
      saveUser(user);

      // Notify Navbar about authentication changes
      window.dispatchEvent(new Event("auth-updated"));

      toast.success("Login successful!");

      // Role-based redirect
      const role = String(user.role ?? "")
        .trim()
        .toLowerCase();

      if (role === "user") {
        router.replace(getRedirectPath() || "/menu");
      } else if (role === "manager") {
        router.replace("/inventory");
      } else if (role === "admin") {
        toast.info("The admin panel is not available yet. Redirecting you to the home page.");
        router.replace("/");
      } else {
        router.replace("/");
      }
    } catch (err: unknown) {
      console.error("Login Error:", err);

      if (
        typeof err === "object" &&
        err !== null &&
        "response" in err
      ) {
        const axiosError = err as {
          response?: {
            data?: {
              errors?: Record<string, string[]>;
              message?: string;
            };
          };
        };

        const data = axiosError.response?.data;

        if (data?.errors) {
          const firstKey = Object.keys(data.errors)[0];

          toast.error(
            data.errors[firstKey]?.[0] ??
              "Please check your input."
          );
        } else if (data?.message) {
          toast.error(data.message);
        } else {
          toast.error("Invalid email or password.");
        }
      } else {
        toast.error(
          "Something went wrong. Please check your backend connection."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#fff8f3] px-4 py-10">
      
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-xl">
        {/* Back to Home  */}
           <div className="mt-5 text-center">
          <Link
            href="/"
            className="text-sm text-gray-500 hover:text-[#8b4513]"
          >
            ← Back to Home
          </Link>
        </div>
        {/* Logo */}
        <div className="mb-8 text-center">
          
          <Link
            href="/"
            className="text-3xl font-bold tracking-tight text-[#8b4513]"
          >
            Cake House
          </Link>

          <p className="mt-2 text-sm text-gray-500">
            Welcome back! Please login to your account.
          </p>
        </div>

        {/* Heading */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900">
            Login
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            Enter your email and password to continue.
          </p>
        </div>

        {/* Login Form */}
        <form onSubmit={handleSubmit} className="space-y-5">

          {/* Email */}
          <div>
            <label
              htmlFor="email"
              className="mb-2 block text-sm font-medium text-gray-700"
            >
              Email Address
            </label>

            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              required
              disabled={loading}
              className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm outline-none transition focus:border-[#8b4513] focus:ring-2 focus:ring-[#8b4513]/20 disabled:bg-gray-100"
            />
          </div>

          {/* Password */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <label
                htmlFor="password"
                className="block text-sm font-medium text-gray-700"
              >
                Password
              </label>

              <Link
                href="/auth/forgot-password"
                className="text-sm font-medium text-[#8b4513] hover:underline"
              >
                Forgot password?
              </Link>
            </div>

            <div className="relative">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                autoComplete="current-password"
                required
                disabled={loading}
                className="w-full rounded-lg border border-gray-300 px-4 py-3 pr-20 text-sm outline-none transition focus:border-[#8b4513] focus:ring-2 focus:ring-[#8b4513]/20 disabled:bg-gray-100"
              />

              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-sm font-medium text-[#8b4513]"
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
          </div>

          {/* Remember Me */}
          <div className="flex items-center">
            <input
              id="rememberMe"
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="h-4 w-4 rounded border-gray-300 accent-[#8b4513]"
            />

            <label
              htmlFor="rememberMe"
              className="ml-2 text-sm text-gray-600"
            >
              Remember me
            </label>
          </div>

          {/* Submit */}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-[#8b4513] px-4 py-3 font-semibold text-white transition hover:bg-[#6f3610] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Logging in..." : "Login"}
          </button>
        </form>

        {/* Register */}
        <p className="mt-6 text-center text-sm text-gray-600">
          Don&apos;t have an account?{" "}
          <Link
            href="/auth/register"
            className="font-semibold text-[#8b4513] hover:underline"
          >
            Create account
          </Link>
        </p>

        {/* Back to Home */}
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
