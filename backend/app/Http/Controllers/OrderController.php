<?php

namespace App\Http\Controllers;

use App\Models\Order;
use App\Models\OrderItem;
use Illuminate\Support\Facades\DB;
use Illuminate\Http\Request;

class OrderController extends Controller
{
    public function inventoryOrders(Request $request)
    {
        $validated = $request->validate([
            'branch_code' => 'nullable|string|exists:branches,branch_code',
        ]);

        $user = $request->user();
        $requestedBranchCode = $validated['branch_code'] ?? null;

        if ($user->role === 'manager') {
            if (!$user->branch_code || ($requestedBranchCode && $requestedBranchCode !== $user->branch_code)) {
                return response()->json([
                    'status' => false,
                    'message' => 'You can only view orders for your assigned branch.',
                ], 403);
            }

            $branchCode = $user->branch_code;
        } elseif ($user->role === 'admin') {
            $branchCode = $requestedBranchCode;
        } else {
            return response()->json([
                'status' => false,
                'message' => 'You are not allowed to view inventory orders.',
            ], 403);
        }

        $ordersQuery = Order::with([
            'items' => function ($query) use ($branchCode) {
                $query->with('product')
                    ->when($branchCode, function ($itemsQuery) use ($branchCode) {
                        $itemsQuery->whereHas('product', function ($productQuery) use ($branchCode) {
                            $productQuery->where('branch_code', $branchCode);
                        });
                    });
            },
        ])
            ->when($branchCode, function ($query) use ($branchCode) {
                $query->whereHas('items.product', function ($productQuery) use ($branchCode) {
                    $productQuery->where('branch_code', $branchCode);
                });
            });

        $orders = $ordersQuery->latest('id')->get();
        $branchNames = DB::table('branches')
            ->when($branchCode, fn ($query) => $query->where('branch_code', $branchCode))
            ->pluck('branch_name', 'branch_code');

        $branchStats = $branchNames->map(function ($name, $code) {
            return [
                'branch_code' => $code,
                'branch_name' => $name,
                'total_orders' => 0,
                'cancelled_orders' => 0,
            ];
        })->all();
        foreach ($orders as $order) {
            $branchCodes = $order->items
                ->map(fn (OrderItem $item) => $item->product?->branch_code)
                ->filter()
                ->unique()
                ->when($branchCode, fn ($codes) => $codes->filter(
                    fn ($code) => $code === $branchCode
                ));

            $orderBranches = $branchCodes->map(function ($code) use (&$branchStats, $branchNames, $order) {
                $name = $branchNames->get($code, $code);

                if (!isset($branchStats[$code])) {
                    $branchStats[$code] = [
                        'branch_code' => $code,
                        'branch_name' => $name,
                        'total_orders' => 0,
                        'cancelled_orders' => 0,
                    ];
                }

                $branchStats[$code]['total_orders']++;
                if ($order->status === 'cancelled') {
                    $branchStats[$code]['cancelled_orders']++;
                }

                return [
                    'branch_code' => $code,
                    'branch_name' => $name,
                ];
            })->values();

            $order->setAttribute('branches', $orderBranches);
        }

        return response()->json([
            'status' => true,
            'orders' => $orders,
            'statistics' => [
                'total_orders' => $orders->count(),
                'cancelled_orders' => $orders->where('status', 'cancelled')->count(),
            ],
            'branches' => collect($branchStats)->sortBy('branch_name')->values(),
        ]);
    }

    public function myOrders(Request $request)
    {
        $user = $request->user();

        $orders = Order::with(['items'])
            ->where('user_id', $user->id)
            ->latest('id')
            ->get();

        return response()->json([
            'status' => true,
            'orders' => $orders,
        ]);
    }
}