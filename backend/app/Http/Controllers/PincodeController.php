<?php

namespace App\Http\Controllers;

use App\Models\Pincode;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class PincodeController extends Controller
{
    public function checkAvailability(string $pincode)
    {
        if (!preg_match('/^\d{6}$/', $pincode)) {
            return response()->json([
                'success' => false,
                'available' => false,
                'message' => 'Please enter a valid 6-digit pincode.',
            ], 422);
        }

        $record = Pincode::where('pincode', $pincode)
            ->where('status', 'Active')
            ->first();

        if (!$record) {
            return response()->json([
                'success' => true,
                'available' => false,
                'message' => 'Sorry, delivery is not available for this pincode.',
            ], 200);
        }

        return response()->json([
            'success' => true,
            'available' => true,
            'message' => 'Delivery is available for this pincode.',
            'data' => [
                'pincode' => $record->pincode,
                'area' => $record->area,
                'district' => $record->district,
                'city' => $record->city,
                'state' => $record->state,
            ],
        ], 200);
    }

    public function index(Request $request)
    {
        $branchCode = $request->user()->branch_code;
        if (!$branchCode) {
            return response()->json(['success' => false, 'message' => 'User branch code not found.'], 403);
        }

        $query = Pincode::where('branch_code', $branchCode);

        if ($request->filled('search')) {
            $search = trim($request->search);
            $query->where(function ($q) use ($search) {
                $q->where('pincode', 'like', "%{$search}%")
                    ->orWhere('area', 'like', "%{$search}%")
                    ->orWhere('city', 'like', "%{$search}%")
                    ->orWhere('state', 'like', "%{$search}%");
            });
        }

        if ($request->filled('status')) {
            $query->where('status', $request->status);
        }

        $pincodes = $query->latest()->get();

        return response()->json([
            'success' => true,
            'message' => 'Pincodes fetched successfully',
            'data' => $pincodes,
        ]);
    }

    public function store(Request $request)
    {
        $branchCode = $request->user()->branch_code;
        if (!$branchCode) {
            return response()->json(['success' => false, 'message' => 'User branch code not found.'], 403);
        }

        $validated = $request->validate([
            'pincode' => [
                'required',
                'digits:6',
                Rule::unique('pincodes', 'pincode')->where('branch_code', $branchCode),
            ],
            'area' => 'nullable|string|max:150',
            'district' => 'nullable|string|max:100',
            'city' => 'required|string|max:100',
            'state' => 'required|string|max:100',
            'status' => 'required|in:Active,Inactive',
        ]);

        $pincode = DB::transaction(function () use ($validated, $branchCode) {
            $record = Pincode::create([
                'unique_id' => 'TEMP-' . Str::uuid(),
                'branch_code' => $branchCode,
                'pincode' => trim($validated['pincode']),
                'area' => isset($validated['area']) ? trim($validated['area']) : null,
                'district' => isset($validated['district']) ? trim($validated['district']) : null,
                'city' => trim($validated['city']),
                'state' => trim($validated['state']),
                'status' => $validated['status'],
            ]);
            $record->unique_id = 'PIN-' . str_pad((string) $record->id, 4, '0', STR_PAD_LEFT);
            $record->save();
            return $record->fresh();
        });

        return response()->json([
            'success' => true,
            'message' => 'Pincode created successfully',
            'data' => $pincode,
        ], 201);
    }

    public function show(Request $request, string $id)
    {
        $record = Pincode::where('branch_code', $request->user()->branch_code)->find($id);
        if (!$record) {
            return response()->json(['success' => false, 'message' => 'Pincode not found'], 404);
        }
        return response()->json(['success' => true, 'message' => 'Pincode fetched successfully', 'data' => $record]);
    }

    public function update(Request $request, string $id)
    {
        $branchCode = $request->user()->branch_code;
        $record = Pincode::where('branch_code', $branchCode)->find($id);
        if (!$record) {
            return response()->json(['success' => false, 'message' => 'Pincode not found'], 404);
        }

        $validated = $request->validate([
            'pincode' => [
                'required',
                'digits:6',
                Rule::unique('pincodes', 'pincode')->where('branch_code', $branchCode)->ignore($record->id),
            ],
            'area' => 'nullable|string|max:150',
            'district' => 'nullable|string|max:100',
            'city' => 'required|string|max:100',
            'state' => 'required|string|max:100',
            'status' => 'required|in:Active,Inactive',
        ]);

        $record->update([
            'pincode' => trim($validated['pincode']),
            'area' => isset($validated['area']) ? trim($validated['area']) : null,
            'district' => isset($validated['district']) ? trim($validated['district']) : null,
            'city' => trim($validated['city']),
            'state' => trim($validated['state']),
            'status' => $validated['status'],
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Pincode updated successfully',
            'data' => $record->fresh(),
        ]);
    }

    public function destroy(Request $request, string $id)
    {
        $record = Pincode::where('branch_code', $request->user()->branch_code)->find($id);
        if (!$record) {
            return response()->json(['success' => false, 'message' => 'Pincode not found'], 404);
        }
        $record->delete();
        return response()->json(['success' => true, 'message' => 'Pincode deleted successfully']);
    }
}
