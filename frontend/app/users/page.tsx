"use client";

export default function Users() {
  return (
    <main className="min-h-screen bg-[#fff8f3] p-6">
      <div className="mx-auto max-w-7xl">
        <h1 className="text-3xl font-bold text-[#8b4513]">
          Welcome to User Panel
        </h1>

        <p className="mt-2 text-gray-600">
          Welcome! You are successfully logged in.
        </p>

        <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
          <div className="rounded-xl bg-white p-6 shadow">
            <h2 className="font-semibold text-gray-800">
              My Profile
            </h2>
            <p className="mt-2 text-sm text-gray-500">
              Manage your personal information.
            </p>
          </div>

          <div className="rounded-xl bg-white p-6 shadow">
            <h2 className="font-semibold text-gray-800">
              My Orders
            </h2>
            <p className="mt-2 text-sm text-gray-500">
              View your orders and order status.
            </p>
          </div>

          <div className="rounded-xl bg-white p-6 shadow">
            <h2 className="font-semibold text-gray-800">
              Settings
            </h2>
            <p className="mt-2 text-sm text-gray-500">
              Manage your account settings.
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}