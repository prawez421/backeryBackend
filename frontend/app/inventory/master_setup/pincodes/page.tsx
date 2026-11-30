"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  Eye,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import axios from "axios";

import axiosInstance from "@/app/api/axiosInstance";
import ProjectApiList from "@/app/api/ProjectApiList";

interface Pincode {
  id: number;
  pincode: string;
  area: string | null;
  district: string | null;
  city: string;
  state: string;
  status: "Active" | "Inactive";
}

interface PincodeForm {
  pincode: string;
  area: string;
  district: string;
  city: string;
  state: string;
  status: "Active" | "Inactive";
}

const emptyForm: PincodeForm = {
  pincode: "",
  area: "",
  district: "",
  city: "",
  state: "",
  status: "Active",
};

export default function PincodeMasterPage() {
  const [pincodes, setPincodes] = useState<Pincode[]>([]);
  const [form, setForm] = useState<PincodeForm>(emptyForm);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [currentPage, setCurrentPage] = useState(1);
  const [modalType, setModalType] = useState<"add" | "edit" | "view" | "delete" | null>(null);
  const [selectedPincode, setSelectedPincode] = useState<Pincode | null>(null);
  const perPage = 10;

  const getErrorMessage = (error: unknown, fallback: string) => {
    if (axios.isAxiosError(error)) {
      const data = error.response?.data as { message?: string; errors?: Record<string, string[]> } | undefined;
      if (data?.errors) {
        const firstError = Object.values(data.errors)[0]?.[0];
        if (firstError) return firstError;
      }
      if (data?.message) return data.message;
    }
    return fallback;
  };

  const fetchPincodes = async () => {
    try {
      setLoading(true);
      const response = await axiosInstance.get(ProjectApiList.pincodeList);
      setPincodes(Array.isArray(response.data?.data) ? response.data.data : []);
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, "Could not load the pincode list."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    const loadPincodes = async () => {
      try {
        setLoading(true);
        const response = await axiosInstance.get(ProjectApiList.pincodeList);
        if (active) setPincodes(Array.isArray(response.data?.data) ? response.data.data : []);
      } catch (error: unknown) {
        if (active) toast.error(getErrorMessage(error, "Could not load the pincode list."));
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadPincodes();
    return () => { active = false; };
  }, []);

  const filteredPincodes = useMemo(() => {
    const value = search.toLowerCase().trim();
    return pincodes.filter((item) => {
      const matchesSearch = [item.pincode, item.area, item.district, item.city, item.state, item.status]
        .some((field) => String(field || "").toLowerCase().includes(value));
      const matchesStatus = statusFilter === "All" || item.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [pincodes, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredPincodes.length / perPage));
  const paginatedPincodes = filteredPincodes.slice((currentPage - 1) * perPage, currentPage * perPage);

  const openAddModal = () => {
    setForm(emptyForm);
    setSelectedPincode(null);
    setModalType("add");
  };

  const openEditModal = (item: Pincode) => {
    setSelectedPincode(item);
    setForm({
      pincode: item.pincode,
      area: item.area || "",
      district: item.district || "",
      city: item.city,
      state: item.state,
      status: item.status,
    });
    setModalType("edit");
  };

  const closeModal = () => {
    setModalType(null);
    setSelectedPincode(null);
    setForm(emptyForm);
  };

  const handleChange = (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = event.target;
    if (name === "pincode") {
      const pincode = value.replace(/\D/g, "").slice(0, 6);
      setForm((previous) => ({ ...previous, pincode }));
      return;
    }
    setForm((previous) => ({ ...previous, [name]: value }));
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!/^\d{6}$/.test(form.pincode)) {
      toast.error("The pincode must contain exactly 6 digits.");
      return;
    }
    if (!form.city.trim() || !form.state.trim()) {
      toast.error("City and state are required.");
      return;
    }

    const payload = {
      pincode: form.pincode,
      area: form.area.trim(),
      district: form.district.trim(),
      city: form.city.trim(),
      state: form.state.trim(),
      status: form.status,
    };

    try {
      setSaving(true);
      if (modalType === "edit" && selectedPincode) {
        await axiosInstance.put(ProjectApiList.pincodeUpdate(selectedPincode.id), payload);
        toast.success("Pincode successfully updated");
      } else {
        await axiosInstance.post(ProjectApiList.pincodeCreate, payload);
        toast.success("Pincode successfully added");
      }
      closeModal();
      await fetchPincodes();
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, "Something went wrong"));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedPincode) return;
    try {
      setSaving(true);
      await axiosInstance.delete(ProjectApiList.pincodeDelete(selectedPincode.id));
      toast.success("Pincode deleted successfully");
      closeModal();
      await fetchPincodes();
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, "Could not delete pincode."));
    } finally {
      setSaving(false);
    }
  };

  const activeCount = pincodes.filter((item) => item.status === "Active").length;
  const inactiveCount = pincodes.filter((item) => item.status === "Inactive").length;

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-6">
      <div className="mb-6 flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Pincode Master</h1>
          <p className="mt-1 text-sm text-gray-500">Manage delivery pincodes and locations</p>
        </div>
        <button onClick={openAddModal} className="flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700">
          <Plus size={18} /> Add New Pincode
        </button>
      </div>

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard title="Total Pincodes" value={pincodes.length} icon={<MapPin size={22} />} color="blue" />
        <StatCard title="Active Pincodes" value={activeCount} icon={<CheckCircle size={22} />} color="green" />
        <StatCard title="Inactive Pincodes" value={inactiveCount} icon={<XCircle size={22} />} color="red" />
      </div>

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-col justify-between gap-3 border-b border-gray-200 p-4 md:flex-row md:items-center">
          <div>
            <h2 className="font-semibold text-gray-800">Pincode List</h2>
            <p className="text-xs text-gray-500">Total {filteredPincodes.length} records found</p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative">
              <Search size={17} className="absolute left-3 top-3 text-gray-400" />
              <input value={search} onChange={(event) => { setSearch(event.target.value); setCurrentPage(1); }} placeholder="Search pincode..." className="w-full rounded-lg border border-gray-300 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-blue-500 sm:w-64" />
            </div>
            <select value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setCurrentPage(1); }} className="rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none">
              <option value="All">All Status</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
            <button onClick={fetchPincodes} disabled={loading} className="flex items-center justify-center gap-2 rounded-lg border border-gray-300 px-4 py-2 text-sm hover:bg-gray-50">
              <RefreshCw size={16} className={loading ? "animate-spin" : ""} /> Refresh
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] text-left text-sm">
            <thead className="bg-gray-100 text-xs uppercase text-gray-600">
              <tr>
                <th className="px-5 py-4">#</th>
                <th className="px-5 py-4">Pincode</th>
                <th className="px-5 py-4">Area</th>
                <th className="px-5 py-4">District</th>
                <th className="px-5 py-4">City</th>
                <th className="px-5 py-4">State</th>
                <th className="px-5 py-4">Status</th>
                <th className="px-5 py-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr><td colSpan={8} className="py-10 text-center text-gray-500">Loading pincodes...</td></tr>
              ) : paginatedPincodes.length === 0 ? (
                <tr><td colSpan={8} className="py-10 text-center text-gray-500">No pincodes found</td></tr>
              ) : paginatedPincodes.map((item, index) => (
                <tr key={item.id} className="hover:bg-gray-50">
                  <td className="px-5 py-4">{(currentPage - 1) * perPage + index + 1}</td>
                  <td className="px-5 py-4 font-semibold text-gray-800">{item.pincode}</td>
                  <td className="px-5 py-4">{item.area || "-"}</td>
                  <td className="px-5 py-4">{item.district || "-"}</td>
                  <td className="px-5 py-4">{item.city}</td>
                  <td className="px-5 py-4">{item.state}</td>
                  <td className="px-5 py-4"><StatusBadge status={item.status} /></td>
                  <td className="px-5 py-4">
                    <div className="flex justify-center gap-2">
                      <ActionButton title="View" onClick={() => { setSelectedPincode(item); setModalType("view"); }}><Eye size={16} /></ActionButton>
                      <ActionButton title="Edit" onClick={() => openEditModal(item)}><Pencil size={16} /></ActionButton>
                      <ActionButton title="Delete" danger onClick={() => { setSelectedPincode(item); setModalType("delete"); }}><Trash2 size={16} /></ActionButton>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {filteredPincodes.length > 0 && (
          <div className="flex items-center justify-between border-t border-gray-200 px-4 py-3">
            <p className="text-xs text-gray-500">Page {currentPage} of {totalPages}</p>
            <div className="flex gap-2">
              <button disabled={currentPage === 1} onClick={() => setCurrentPage((page) => page - 1)} className="rounded border px-3 py-2 disabled:opacity-40"><ChevronLeft size={16} /></button>
              <button disabled={currentPage === totalPages} onClick={() => setCurrentPage((page) => page + 1)} className="rounded border px-3 py-2 disabled:opacity-40"><ChevronRight size={16} /></button>
            </div>
          </div>
        )}
      </div>

      {(modalType === "add" || modalType === "edit") && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b px-5 py-4">
              <h3 className="text-lg font-semibold">{modalType === "add" ? "Add Pincode" : "Edit Pincode"}</h3>
              <button onClick={closeModal}><X size={20} /></button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4 p-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Pincode *">
                  <input name="pincode" inputMode="numeric" maxLength={6} value={form.pincode} onChange={handleChange} placeholder="6-digit pincode" className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500" />
                </Field>
                <Field label="State">
                  <input name="state" value={form.state} onChange={handleChange} placeholder="State name" className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500" />
                </Field>
                <Field label="District">
                  <input name="district" value={form.district} onChange={handleChange} placeholder="District name" className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500" />
                </Field>
                <Field label="City">
                  <input name="city" value={form.city} onChange={handleChange} placeholder="City name" className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500" />
                </Field>
                <Field label="Area / Locality">
                  <input name="area" value={form.area} onChange={handleChange} placeholder="Area / Locality" className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500" />
                </Field>
              </div>
              <Field label="Status *">
                <select name="status" value={form.status} onChange={handleChange} className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500">
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </Field>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={closeModal} className="rounded-lg border px-4 py-2 text-sm">Cancel</button>
                <button type="submit" disabled={saving} className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white disabled:opacity-60">
                  {saving ? "Saving..." : modalType === "add" ? "Add Pincode" : "Update Pincode"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {modalType === "view" && selectedPincode && (
        <Modal title="Pincode Details" onClose={closeModal}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Detail label="Pincode" value={selectedPincode.pincode} />
            <Detail label="Area" value={selectedPincode.area || "-"} />
            <Detail label="District" value={selectedPincode.district || "-"} />
            <Detail label="City" value={selectedPincode.city} />
            <Detail label="State" value={selectedPincode.state} />
            <Detail label="Status" value={selectedPincode.status} />
          </div>
        </Modal>
      )}

      {modalType === "delete" && selectedPincode && (
        <Modal title="Delete Pincode" onClose={closeModal}>
          <p className="text-sm text-gray-600">Delete pincode <strong>{selectedPincode.pincode}</strong> ({selectedPincode.city})?</p>
          <div className="mt-5 flex justify-end gap-3">
            <button onClick={closeModal} className="rounded-lg border px-4 py-2 text-sm">Cancel</button>
            <button onClick={handleDelete} disabled={saving} className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">{saving ? "Deleting..." : "Delete"}</button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function StatCard({ title, value, icon, color }: { title: string; value: number; icon: React.ReactNode; color: "blue" | "green" | "red" }) {
  const colors = { blue: "bg-blue-50 text-blue-600", green: "bg-green-50 text-green-600", red: "bg-red-50 text-red-600" };
  return <div className="flex items-center justify-between rounded-xl border border-gray-200 bg-white p-5 shadow-sm"><div><p className="text-xs font-medium uppercase text-gray-500">{title}</p><p className="mt-2 text-2xl font-bold text-gray-800">{value}</p></div><div className={`rounded-lg p-3 ${colors[color]}`}>{icon}</div></div>;
}

function StatusBadge({ status }: { status: "Active" | "Inactive" }) {
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${status === "Active" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>{status}</span>;
}

function ActionButton({ children, title, onClick, danger }: { children: React.ReactNode; title: string; onClick: () => void; danger?: boolean }) {
  return <button title={title} onClick={onClick} className={`rounded-md border p-2 ${danger ? "border-red-200 text-red-600 hover:bg-red-50" : "border-gray-200 text-gray-600 hover:bg-gray-50"}`}>{children}</button>;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block"><span className="mb-1.5 block text-sm font-medium text-gray-700">{label}</span>{children}</label>;
}

function Detail({ label, value }: { label: string; value: string }) {
  return <div className="rounded-lg bg-gray-50 p-3"><p className="text-xs text-gray-500">{label}</p><p className="mt-1 font-medium text-gray-800">{value}</p></div>;
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"><div className="w-full max-w-lg rounded-xl bg-white shadow-xl"><div className="flex items-center justify-between border-b px-5 py-4"><h3 className="text-lg font-semibold">{title}</h3><button onClick={onClose}><X size={20} /></button></div><div className="p-5">{children}</div></div></div>;
}
