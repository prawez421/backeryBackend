<?php

namespace App\Http\Controllers;

use App\Models\Cart;
use App\Models\CartItem;
use App\Models\Payment;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class CheckoutController extends Controller
{
    public function preparePayment(Request $request)
    {
        $user = $request->user();

        if (! $user) {
            return response()->json([
                'status' => false,
                'message' => 'You must be signed in to check out.',
            ], 401);
        }

        $data = $request->validate([
            'customer_name' => 'required|string|max:150',
            'customer_phone' => 'required|string|max:20',
            'customer_email' => 'nullable|email|max:150',
            'address_line' => 'required|string|max:500',
            'landmark' => 'nullable|string|max:200',
            'city' => 'required|string|max:100',
            'pincode' => 'required|digits:6',
            'delivery_date' => 'required|date|after_or_equal:today',
            'delivery_slot' => 'nullable|string|max:100',
            'delivery_note' => 'nullable|string|max:500',
            'payment_method' => 'required|in:online,upi',
            'session_id' => 'nullable|string|max:255',
        ]);

        $sessionId = trim((string) (
            $request->header('X-Session-Id') ?? $data['session_id'] ?? ''
        ));

        $payment = DB::transaction(function () use ($user, $data, $sessionId) {
            $cart = Cart::with('items.product')
                ->where('user_id', $user->id)
                ->where('status', 'active')
                ->whereHas('items')
                ->latest('id')
                ->first();

            if ($sessionId !== '') {
                $guestCart = Cart::with('items.product')
                    ->where('session_id', $sessionId)
                    ->whereNull('user_id')
                    ->where('status', 'active')
                    ->whereHas('items')
                    ->latest('id')
                    ->first();

                if ($guestCart && ! $cart) {
                    $guestCart->update(['user_id' => $user->id]);
                    $cart = $guestCart;
                } elseif ($guestCart && $guestCart->id !== $cart->id) {
                    foreach ($guestCart->items as $guestItem) {
                        $existingQuery = $cart->items()
                            ->where('product_id', $guestItem->product_id)
                            ->where('cake_message', $guestItem->cake_message ?? '');

                        if ($guestItem->purchase_item_id === null) {
                            $existingQuery->whereNull('purchase_item_id');
                        } else {
                            $existingQuery->where(
                                'purchase_item_id',
                                $guestItem->purchase_item_id
                            );
                        }

                        $existing = $existingQuery->first();

                        if ($existing) {
                            $existing->increment(
                                'quantity',
                                max(1, (int) $guestItem->quantity)
                            );
                        } else {
                            $cart->items()->create([
                                'product_id' => $guestItem->product_id,
                                'purchase_item_id' => $guestItem->purchase_item_id,
                                'quantity' => max(1, (int) $guestItem->quantity),
                                'price' => (float) $guestItem->price,
                                'cake_message' => $guestItem->cake_message ?? '',
                            ]);
                        }
                    }

                    $guestCart->items()->delete();
                    $guestCart->update(['status' => 'converted']);
                    $cart->load('items.product');
                }
            }

            if (! $cart || $cart->items->isEmpty()) {
                return null;
            }

            $cartSnapshot = $cart->items->map(function (CartItem $item) {
                $quantity = max(1, (int) $item->quantity);
                $price = round((float) $item->price, 2);
                $product = $item->product;

                return [
                    'cart_item_id' => (int) $item->id,
                    'product_id' => (int) $item->product_id,
                    'purchase_item_id' => $item->purchase_item_id
                        ? (int) $item->purchase_item_id
                        : null,
                    'product_name' => (string) (
                        $product?->product_name
                        ?? $product?->name
                        ?? $product?->title
                        ?? ('Product #'.$item->product_id)
                    ),
                    'quantity' => $quantity,
                    'price' => $price,
                    'total' => round($quantity * $price, 2),
                    'cake_message' => (string) ($item->cake_message ?? ''),
                ];
            })->all();

            $subtotal = round(
                array_sum(array_column($cartSnapshot, 'total')),
                2
            );
            $deliveryCharge = 0.00;
            $discount = 0.00;
            $grandTotal = max(
                0,
                round($subtotal + $deliveryCharge - $discount, 2)
            );

            $checkoutData = [
                'cart_id' => $cart->id,
                'customer_name' => $data['customer_name'],
                'customer_phone' => $data['customer_phone'],
                'customer_email' => $data['customer_email'] ?? $user->email,
                'address_line' => $data['address_line'],
                'landmark' => $data['landmark'] ?? null,
                'city' => $data['city'],
                'pincode' => $data['pincode'],
                'delivery_date' => $data['delivery_date'],
                'delivery_slot' => $data['delivery_slot'] ?? null,
                'delivery_note' => $data['delivery_note'] ?? null,
                'payment_method' => $data['payment_method'],
                'subtotal' => $subtotal,
                'delivery_charge' => $deliveryCharge,
                'discount' => $discount,
                'grand_total' => $grandTotal,
            ];

            return Payment::create([
                'user_id' => $user->id,
                'gateway' => 'razorpay',
                'method' => $data['payment_method'],
                'amount' => $grandTotal,
                'currency' => 'INR',
                'status' => 'created',
                'checkout_data' => $checkoutData,
                'cart_snapshot' => $cartSnapshot,
            ]);
        });

        if (! $payment) {
            return response()->json([
                'status' => false,
                'message' => 'Your cart is empty.',
            ], 422);
        }

        return response()->json([
            'status' => true,
            'message' => 'Checkout is ready. Complete payment to place your order.',
            'checkout_payment_id' => $payment->id,
            'amount' => $payment->amount,
            'currency' => $payment->currency,
        ], 201);
    }
}
