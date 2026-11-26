<?php

namespace App\Http\Controllers;

use App\Models\Cart;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Payment;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Razorpay\Api\Api;
use Razorpay\Api\Errors\BadRequestError;
use Razorpay\Api\Errors\SignatureVerificationError;
use Throwable;

class PaymentController extends Controller
{
    private function getRazorpayCredentials(): array
    {
        $key = trim((string) config('razorpay.key', ''));
        $secret = trim((string) config('razorpay.secret', ''));

        $isPlaceholder =
            $key === '' ||
            $secret === '' ||
            preg_match('/your[\W_]*key[\W_]*id|placeholder|change[\W_]*me/i', $key) === 1 ||
            preg_match('/your[\W_]*key[\W_]*secret|placeholder|change[\W_]*me/i', $secret) === 1;

        if ($isPlaceholder) {
            abort(422, 'Razorpay credentials are missing or still contain placeholder values. Set a valid key ID and its matching secret in backend/.env.');
        }

        if (preg_match('/^rzp_(?:test|live)_[A-Za-z0-9]+$/i', $key) !== 1) {
            abort(422, 'Invalid Razorpay key ID. It must start with rzp_test_ or rzp_live_.');
        }

        return [$key, $secret];
    }

    private function razorpayApi(): Api
    {
        [$key, $secret] = $this->getRazorpayCredentials();

        return new Api($key, $secret);
    }

    public function createOrder(Request $request)
    {
        $data = $request->validate([
            'payment_id' => 'required_without:order_id|prohibits:order_id|integer|exists:payments,id',
            'order_id' => 'required_without:payment_id|prohibits:payment_id|integer|exists:orders,id',
        ]);

        $user = $request->user();
        $legacyOrder = null;

        if (isset($data['payment_id'])) {
            $payment = Payment::where('user_id', $user->id)
                ->whereNull('order_id')
                ->findOrFail($data['payment_id']);
        } else {
            $legacyOrder = Order::where('user_id', $user->id)
                ->findOrFail($data['order_id']);

            if ($legacyOrder->payment_status === 'paid') {
                return response()->json([
                    'status' => false,
                    'message' => 'This order has already been paid.',
                ], 422);
            }

            $payment = Payment::where('order_id', $legacyOrder->id)
                ->where('user_id', $user->id)
                ->where('status', 'created')
                ->latest('id')
                ->first();

            if (! $payment) {
                $payment = Payment::create([
                    'order_id' => $legacyOrder->id,
                    'user_id' => $user->id,
                    'gateway' => 'razorpay',
                    'method' => $legacyOrder->payment_method,
                    'amount' => $legacyOrder->grand_total,
                    'currency' => 'INR',
                    'status' => 'created',
                ]);
            }
        }

        if ($payment->status !== 'created') {
            return response()->json([
                'status' => false,
                'message' => 'This checkout payment is no longer available.',
            ], 422);
        }

        $amountInPaise = (int) round((float) $payment->amount * 100);

        if ($amountInPaise < 100) {
            return response()->json([
                'status' => false,
                'message' => 'The payment amount must be at least ₹1.',
            ], 422);
        }

        [$key, $secret] = $this->getRazorpayCredentials();

        try {
            if (! $payment->gateway_order_id) {
                $rzpOrder = (new Api($key, $secret))->order->create([
                    'receipt' => $legacyOrder
                        ? (string) $legacyOrder->order_number
                        : 'checkout-'.$payment->id,
                    'amount' => $amountInPaise,
                    'currency' => $payment->currency,
                    'notes' => [
                        'payment_id' => (string) $payment->id,
                        'order_id' => (string) ($legacyOrder?->id ?? ''),
                        'user_id' => (string) $user->id,
                    ],
                ]);

                $payment->update([
                    'gateway_order_id' => $rzpOrder['id'],
                ]);
            }

            $checkoutData = $payment->checkout_data ?? [];

            return response()->json([
                'status' => true,
                'key' => $key,
                'payment_id' => $payment->id,
                'checkout_payment_id' => $payment->id,
                'razorpay_order_id' => $payment->gateway_order_id,
                'amount' => $amountInPaise,
                'currency' => $payment->currency,
                'order_number' => $legacyOrder?->order_number,
                'customer' => [
                    'name' => $legacyOrder?->customer_name
                        ?? $checkoutData['customer_name']
                        ?? '',
                    'email' => $legacyOrder?->customer_email
                        ?? $checkoutData['customer_email']
                        ?? '',
                    'phone' => $legacyOrder?->customer_phone
                        ?? $checkoutData['customer_phone']
                        ?? '',
                ],
            ]);
        } catch (BadRequestError $e) {
            \Illuminate\Support\Facades\Log::error('Razorpay order API returned an error', [
                'payment_id' => $payment->id ?? null,
                'exception' => get_class($e),
                'error' => $e->getMessage(),
            ]);

            $rawMessage = strtolower($e->getMessage());
            $isAuthError = str_contains($rawMessage, 'authentication failed')
                || str_contains($rawMessage, 'invalid key')
                || str_contains($rawMessage, 'unauthorized');

            return response()->json([
                'status' => false,
                'message' => $isAuthError
                    ? 'Razorpay authentication failed. Verify matching active Key ID and Secret in backend/.env, then run php artisan optimize:clear.'
                    : 'Razorpay order creation failed. Check backend storage/logs/laravel.log for details.',
            ], 422);
        } catch (Throwable $e) {
            // Log the actual exception on the backend; never expose secrets or raw gateway data to the client.
            \Illuminate\Support\Facades\Log::error('Payment order creation failed', [
                'payment_id' => $payment->id ?? null,
                'exception' => get_class($e),
                'error' => $e->getMessage(),
            ]);

            $rawMessage = strtolower($e->getMessage());
            $isAuthError = str_contains($rawMessage, 'authentication failed')
                || str_contains($rawMessage, 'invalid key')
                || str_contains($rawMessage, 'unauthorized');

            return response()->json([
                'status' => false,
                'message' => $isAuthError
                    ? 'Razorpay authentication failed. Verify matching active Key ID and Secret in backend/.env, then run php artisan optimize:clear.'
                    : 'Payment order could not be created. Check backend storage/logs/laravel.log for details.',
            ], 422);
        }
    }

    public function verifyPayment(Request $request)
    {
        $data = $request->validate([
            'payment_id' => 'required|integer|exists:payments,id',
            'razorpay_order_id' => 'required|string',
            'razorpay_payment_id' => 'required|string',
            'razorpay_signature' => 'required|string',
        ]);

        $user = $request->user();

        $payment = Payment::where('user_id', $user->id)
            ->findOrFail($data['payment_id']);

        if ($payment->status === 'paid' && $payment->order_id) {
            return response()->json([
                'status' => true,
                'message' => 'Payment has already been verified.',
                'order' => Order::with('items')->findOrFail($payment->order_id),
            ]);
        }

        if (
            $payment->status !== 'created' ||
            ! $payment->gateway_order_id ||
            $payment->gateway_order_id !== $data['razorpay_order_id']
        ) {
            return response()->json([
                'status' => false,
                'message' => 'The payment does not match this checkout.',
            ], 422);
        }

        try {
            $api = $this->razorpayApi();
            $api->utility->verifyPaymentSignature([
                'razorpay_order_id' => $data['razorpay_order_id'],
                'razorpay_payment_id' => $data['razorpay_payment_id'],
                'razorpay_signature' => $data['razorpay_signature'],
            ]);

            $order = DB::transaction(function () use ($payment, $data, $user) {
                $payment = Payment::whereKey($payment->id)
                    ->lockForUpdate()
                    ->firstOrFail();

                if ($payment->status === 'paid' && $payment->order_id) {
                    return Order::with('items')->findOrFail($payment->order_id);
                }

                if ($payment->status !== 'created') {
                    throw new \RuntimeException('This checkout payment is no longer available.');
                }

                $checkoutData = $payment->checkout_data ?? [];
                $cartSnapshot = $payment->cart_snapshot ?? [];
                $legacyOrder = null;

                if ($payment->order_id) {
                    $legacyOrder = Order::where('user_id', $user->id)
                        ->lockForUpdate()
                        ->findOrFail($payment->order_id);
                    $order = $legacyOrder;
                } else {
                    if ($checkoutData === [] || $cartSnapshot === []) {
                        throw new \RuntimeException('Checkout details are missing for this payment.');
                    }

                    $order = Order::create([
                        'order_number' => 'ALB-'.now()->format('Ymd').'-'.strtoupper(Str::random(5)),
                        'user_id' => $user->id,
                        'cart_id' => $checkoutData['cart_id'] ?? null,
                        'customer_name' => $checkoutData['customer_name'],
                        'customer_phone' => $checkoutData['customer_phone'],
                        'customer_email' => $checkoutData['customer_email'] ?? null,
                        'address_line' => $checkoutData['address_line'],
                        'landmark' => $checkoutData['landmark'] ?? null,
                        'city' => $checkoutData['city'],
                        'pincode' => $checkoutData['pincode'],
                        'delivery_date' => $checkoutData['delivery_date'],
                        'delivery_slot' => $checkoutData['delivery_slot'] ?? null,
                        'delivery_note' => $checkoutData['delivery_note'] ?? null,
                        'payment_method' => $checkoutData['payment_method'],
                        'payment_status' => 'paid',
                        'subtotal' => $checkoutData['subtotal'],
                        'delivery_charge' => $checkoutData['delivery_charge'],
                        'discount' => $checkoutData['discount'],
                        'grand_total' => $checkoutData['grand_total'],
                        'status' => 'confirmed',
                    ]);

                    foreach ($cartSnapshot as $item) {
                        OrderItem::create([
                            'order_id' => $order->id,
                            'product_id' => $item['product_id'] ?? null,
                            'purchase_item_id' => $item['purchase_item_id'] ?? null,
                            'product_name' => $item['product_name'],
                            'quantity' => $item['quantity'],
                            'price' => $item['price'],
                            'total' => $item['total'],
                            'cake_message' => $item['cake_message'] ?? '',
                        ]);
                    }
                }

                $payment->update([
                    'order_id' => $order->id,
                    'gateway_payment_id' => $data['razorpay_payment_id'],
                    'gateway_signature' => $data['razorpay_signature'],
                    'status' => 'paid',
                    'payload' => $data,
                ]);

                if ($legacyOrder) {
                    $legacyOrder->update([
                        'payment_status' => 'paid',
                        'status' => 'confirmed',
                    ]);

                    return $legacyOrder->load('items');
                }

                $cartId = $checkoutData['cart_id'] ?? null;
                if ($cartId) {
                    $cart = Cart::where('id', $cartId)
                        ->where('user_id', $user->id)
                        ->lockForUpdate()
                        ->first();

                    if ($cart) {
                        foreach ($cartSnapshot as $item) {
                            $cartItemId = $item['cart_item_id'] ?? null;
                            if (! $cartItemId) {
                                continue;
                            }

                            $cartItem = $cart->items()
                                ->whereKey($cartItemId)
                                ->lockForUpdate()
                                ->first();

                            if (! $cartItem) {
                                continue;
                            }

                            $remainingQuantity = (int) $cartItem->quantity
                                - (int) $item['quantity'];

                            if ($remainingQuantity > 0) {
                                $cartItem->update([
                                    'quantity' => $remainingQuantity,
                                ]);
                            } else {
                                $cartItem->delete();
                            }
                        }

                        if (! $cart->items()->exists()) {
                            $cart->update(['status' => 'converted']);
                        }
                    }
                }

                return $order->load('items');
            });

            return response()->json([
                'status' => true,
                'message' => 'Payment verified and order confirmed.',
                'order' => $order,
            ]);
        } catch (SignatureVerificationError $e) {
            return response()->json([
                'status' => false,
                'message' => 'Payment signature verification failed.',
            ], 422);
        } catch (Throwable $e) {
            return response()->json([
                'status' => false,
                'message' => $e->getMessage() ?: 'Payment verification failed.',
            ], 422);
        }
    }
}
