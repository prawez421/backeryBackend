<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class UpiPaymentSettingController extends Controller
{
    public function show(Request $request)
    {
        $setting = DB::table('payment_settings')
            ->where('is_active', true)
            ->orderByDesc('id')
            ->first();

        $amount = null;
        if ($request->filled('payment_id')) {
            $payment = DB::table('payments')
                ->where('id', (int) $request->query('payment_id'))
                ->first();
            if ($payment) {
                $amount = (float) $payment->amount;
            }
        }

        $qrImageUrl = null;
        if ($setting && !empty($setting->qr_image)) {
            $qrImageUrl = Storage::disk('public')->url($setting->qr_image);
        }

        return response()->json([
            'status' => true,
            'data' => [
                'merchant_name' => $setting->merchant_name ?? 'ALIBROS Bakery',
                'upi_id'        => $setting->upi_id ?? '',
                'qr_image'      => $qrImageUrl,
                'qr_code_url'   => $qrImageUrl,
                'amount'        => $amount,
            ],
        ]);
    }

    public function update(Request $request)
    {
        $validated = $request->validate([
            'merchant_name' => 'required|string|max:150',
            'upi_id'        => 'required|string|max:120',
            'qr_image'      => 'nullable|image|mimes:png,jpg,jpeg,webp|max:2048',
        ]);

        $existing = DB::table('payment_settings')->orderByDesc('id')->first();
        $qrPath = $existing->qr_image ?? null;

        if ($request->hasFile('qr_image')) {
            if ($qrPath && Storage::disk('public')->exists($qrPath)) {
                Storage::disk('public')->delete($qrPath);
            }
            $qrPath = $request->file('qr_image')->store('qr-codes', 'public');
        }

        if ($existing) {
            DB::table('payment_settings')
                ->where('id', $existing->id)
                ->update([
                    'merchant_name' => $validated['merchant_name'],
                    'upi_id'        => $validated['upi_id'],
                    'qr_image'      => $qrPath,
                    'is_active'     => true,
                    'updated_at'    => now(),
                ]);
        } else {
            DB::table('payment_settings')->insert([
                'merchant_name' => $validated['merchant_name'],
                'upi_id'        => $validated['upi_id'],
                'qr_image'      => $qrPath,
                'is_active'     => true,
                'created_at'    => now(),
                'updated_at'    => now(),
            ]);
        }

        return response()->json([
            'status'  => true,
            'message' => 'UPI ID and QR code updated successfully.',
            'data'    => [
                'merchant_name' => $validated['merchant_name'],
                'upi_id'        => $validated['upi_id'],
                'qr_image'      => $qrPath ? Storage::disk('public')->url($qrPath) : null,
            ],
        ]);
    }
}