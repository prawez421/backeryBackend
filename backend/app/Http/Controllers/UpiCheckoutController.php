<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class UpiCheckoutController extends Controller
{
    public function preparePayment(Request $request)
    {
        $validated = $request->validate([
            'customer_name' => 'required|string|max:150',
            'customer_phone' => 'required|digits:10',
            'customer_email' => 'nullable|email|max:150',
            'address_line' => 'required|string|max:500',
            'landmark' => 'nullable|string|max:200',
            'city' => 'required|string|max:120',
            'pincode' => 'required|digits:6',
            'delivery_date' => 'required|date',
            'delivery_slot' => 'nullable|string|max:100',
            'delivery_note' => 'nullable|string|max:300',
            'payment_method' => 'required|in:upi',
            'session_id' => 'nullable|string|max:150',
        ]);

        $user = $request->user();
        $sessionId = trim((string) (
            $request->header('X-Session-Id') ?? $validated['session_id'] ?? ''
        ));

        $cart = DB::table('carts')
            ->where('user_id', $user->id)
            ->where('status', 'active')
            ->whereExists(function ($query) {
                $query->selectRaw('1')
                    ->from('cart_items')
                    ->whereColumn('cart_items.cart_id', 'carts.id');
            })
            ->orderBy('id')
            ->first();

        if (!$cart && $sessionId !== '') {
            $cart = DB::table('carts')
                ->where('session_id', $sessionId)
                ->whereNull('user_id')
                ->where('status', 'active')
                ->whereExists(function ($query) {
                    $query->selectRaw('1')
                        ->from('cart_items')
                        ->whereColumn('cart_items.cart_id', 'carts.id');
                })
                ->orderBy('id')
                ->first();
        }

        $cartItems = $cart
            ? DB::table('cart_items')
                ->leftJoin('products', 'cart_items.product_id', '=', 'products.id')
                ->where('cart_items.cart_id', $cart->id)
                ->select(
                    'cart_items.id as cart_item_id',
                    'cart_items.product_id',
                    'cart_items.purchase_item_id',
                    'cart_items.cake_message',
                    'cart_items.quantity',
                    DB::raw('COALESCE(cart_items.price, 0) as unit_price'),
                    DB::raw('COALESCE(products.product_name, CONCAT("Product #", cart_items.product_id)) as product_name')
                )
                ->get()
            : collect();

        if ($cartItems->isEmpty()) {
            return response()->json([
                'status' => false,
                'message' => 'Your cart is empty.',
            ], 422);
        }

        $subtotal = round($cartItems->sum(
            fn ($item) => (float) $item->unit_price * (int) $item->quantity
        ), 2);

        $cartSnapshot = $cartItems->map(fn ($item) => [
            'cart_item_id' => (int) $item->cart_item_id,
            'product_id' => (int) $item->product_id,
            'purchase_item_id' => $item->purchase_item_id ? (int) $item->purchase_item_id : null,
            'product_name' => (string) $item->product_name,
            'quantity' => (int) $item->quantity,
            'price' => round((float) $item->unit_price, 2),
            'total' => round((float) $item->unit_price * (int) $item->quantity, 2),
            'cake_message' => (string) ($item->cake_message ?? ''),
        ]);

        $checkoutData = [
            'cart_id' => $cart->id,
            'customer_name' => $validated['customer_name'],
            'customer_phone' => $validated['customer_phone'],
            'customer_email' => $validated['customer_email'] ?? null,
            'address_line' => $validated['address_line'],
            'landmark' => $validated['landmark'] ?? null,
            'city' => $validated['city'],
            'pincode' => $validated['pincode'],
            'delivery_date' => $validated['delivery_date'],
            'delivery_slot' => $validated['delivery_slot'] ?? null,
            'delivery_note' => $validated['delivery_note'] ?? null,
            'payment_method' => 'upi',
            'subtotal' => $subtotal,
            'delivery_charge' => 0,
            'discount' => 0,
            'grand_total' => $subtotal,
        ];

        $paymentId = DB::table('payments')->insertGetId([
            'order_id' => null,
            'user_id' => $user->id,
            'gateway' => 'manual_upi',
            'method' => 'upi',
            'amount' => $subtotal,
            'currency' => 'INR',
            'status' => 'created',
            'checkout_data' => json_encode($checkoutData),
            'cart_snapshot' => json_encode($cartSnapshot->values()),
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return response()->json([
            'status' => true,
            'checkout_payment_id' => $paymentId,
            'amount' => $subtotal,
        ], 201);
    }

    public function confirmUpiAndPlaceOrder(Request $request)
    {
        $validated = $request->validate([
            'payment_id' => 'required|integer|exists:payments,id',
            'utr_number' => 'nullable|string|max:100',
        ]);

        $user = $request->user();

        return DB::transaction(function () use ($validated, $user) {
            $payment = DB::table('payments')
                ->where('id', $validated['payment_id'])
                ->where('user_id', $user->id)
                ->lockForUpdate()
                ->first();

            if (!$payment) {
                return response()->json([
                    'status' => false,
                    'message' => 'Payment record not found.',
                ], 404);
            }

            if (!empty($payment->order_id)) {
                $existingOrder = DB::table('orders')->where('id', $payment->order_id)->first();
                return response()->json([
                    'status' => true,
                    'message' => 'The order has already been placed.',
                    'order' => $existingOrder,
                ]);
            }

            $checkout = json_decode($payment->checkout_data, true) ?: [];
            $items = json_decode($payment->cart_snapshot, true) ?: [];

            if ($checkout === [] || $items === []) {
                return response()->json([
                    'status' => false,
                    'message' => 'Checkout details are missing.',
                ], 422);
            }

            $orderNumber = 'ALB-' . strtoupper(Str::random(8));

            $orderId = DB::table('orders')->insertGetId([
                'order_number' => $orderNumber,
                'user_id' => $user->id,
                'cart_id' => $checkout['cart_id'] ?? null,
                'customer_name' => $checkout['customer_name'],
                'customer_phone' => $checkout['customer_phone'],
                'customer_email' => $checkout['customer_email'] ?? null,
                'address_line' => $checkout['address_line'],
                'landmark' => $checkout['landmark'] ?? null,
                'city' => $checkout['city'],
                'pincode' => $checkout['pincode'],
                'delivery_date' => $checkout['delivery_date'],
                'delivery_slot' => $checkout['delivery_slot'] ?? null,
                'delivery_note' => $checkout['delivery_note'] ?? null,
                'payment_method' => 'upi',
                'payment_status' => 'paid',
                'subtotal' => $checkout['subtotal'] ?? $payment->amount,
                'delivery_charge' => $checkout['delivery_charge'] ?? 0,
                'discount' => $checkout['discount'] ?? 0,
                'grand_total' => $checkout['grand_total'] ?? $payment->amount,
                'status' => 'confirmed',
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            foreach ($items as $item) {
                $qty = (int) ($item['quantity'] ?? 1);
                $price = (float) ($item['price'] ?? 0);

                DB::table('order_items')->insert([
                    'order_id' => $orderId,
                    'product_id' => $item['product_id'] ?? null,
                    'purchase_item_id' => $item['purchase_item_id'] ?? null,
                    'product_name' => (string) ($item['product_name'] ?? 'Item'),
                    'cake_message' => Str::limit((string) ($item['cake_message'] ?? ''), 25, ''),
                    'quantity' => $qty,
                    'price' => $price,
                    'total' => $price * $qty,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            }

            DB::table('payments')
                ->where('id', $payment->id)
                ->update([
                    'order_id' => $orderId,
                    'gateway_payment_id' => $validated['utr_number'] ?? null,
                    'status' => 'paid',
                    'payload' => json_encode([
                        'utr_number' => $validated['utr_number'] ?? null,
                        'confirmed_at' => now()->toDateTimeString(),
                    ]),
                    'updated_at' => now(),
                ]);

            if (!empty($checkout['cart_id'])) {
                DB::table('cart_items')->where('cart_id', $checkout['cart_id'])->delete();
                DB::table('carts')
                    ->where('id', $checkout['cart_id'])
                    ->where('user_id', $user->id)
                    ->update([
                        'status' => 'converted',
                        'updated_at' => now(),
                    ]);
            }

            $order = DB::table('orders')->where('id', $orderId)->first();

            return response()->json([
                'status' => true,
                'message' => 'Payment confirmed and order placed successfully.',
                'order' => $order,
            ], 201);
        });
    }
}
