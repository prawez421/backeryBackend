<?php

namespace App\Http\Controllers;

use App\Models\Order;
use Illuminate\Http\Request;

class OrderController extends Controller
{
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