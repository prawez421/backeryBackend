<?php

namespace App\Http\Controllers;

use App\Models\Order;
use App\Models\Payment;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class AccountController extends Controller
{
    public function profile(Request $request)
    {
        $user = $request->user()->loadMissing('branch');
        $data = $user->only(['id', 'name', 'email', 'phone', 'role', 'branch_code']);
        $data['branch'] = $user->branch
            ? $user->branch->only(['branch_name', 'branch_code', 'city', 'phone', 'email'])
            : null;

        return response()->json([
            'data' => $data,
        ]);
    }

    public function updateProfile(Request $request)
    {
        $user = $request->user();
        $data = $request->validate([
            'name' => 'required|string|max:255',
            'email' => ['required', 'email', 'max:255', Rule::unique('users')->ignore($user->id)],
            'phone' => ['nullable', 'string', 'max:20', Rule::unique('users')->ignore($user->id)],
        ]);

        $user->update($data);

        return response()->json([
            'message' => 'Profile updated.',
            'data' => $user->fresh()->only(['id', 'name', 'email', 'phone']),
        ]);
    }

    public function changePassword(Request $request)
    {
        $data = $request->validate([
            'current_password' => 'required|string',
            'password' => 'required|string|min:8|confirmed',
        ]);

        $user = $request->user();
        if (!Hash::check($data['current_password'], $user->password)) {
            throw ValidationException::withMessages([
                'current_password' => ['The current password is incorrect.'],
            ]);
        }

        $user->password = $data['password'];
        $user->save();

        return response()->json([
            'message' => 'Password changed successfully.',
        ]);
    }

    public function addresses(Request $request)
    {
        return response()->json([
            'data' => DB::table('user_addresses')
                ->where('user_id', $request->user()->id)
                ->orderByDesc('is_default')
                ->orderByDesc('id')
                ->get(),
        ]);
    }

    public function storeAddress(Request $request)
    {
        $data = $this->validateAddress($request);
        $userId = $request->user()->id;

        $addressId = DB::transaction(function () use ($data, $userId) {
            if ($data['is_default'] ?? false) {
                DB::table('user_addresses')->where('user_id', $userId)->update(['is_default' => false]);
            }

            return DB::table('user_addresses')->insertGetId([
                ...$data,
                'user_id' => $userId,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        });

        return response()->json([
            'message' => 'Address saved.',
            'data' => DB::table('user_addresses')->where('id', $addressId)->first(),
        ], 201);
    }

    public function updateAddress(Request $request, int $addressId)
    {
        $data = $this->validateAddress($request);
        $userId = $request->user()->id;

        $updated = DB::transaction(function () use ($data, $userId, $addressId) {
            $address = DB::table('user_addresses')
                ->where('id', $addressId)
                ->where('user_id', $userId)
                ->lockForUpdate()
                ->first();

            if (!$address) return false;

            if ($data['is_default'] ?? false) {
                DB::table('user_addresses')->where('user_id', $userId)->update(['is_default' => false]);
            }

            DB::table('user_addresses')
                ->where('id', $addressId)
                ->where('user_id', $userId)
                ->update([...$data, 'updated_at' => now()]);

            return true;
        });

        if (!$updated) abort(404, 'Address not found.');

        return response()->json([
            'message' => 'Address updated.',
            'data' => DB::table('user_addresses')->where('id', $addressId)->first(),
        ]);
    }

    public function deleteAddress(Request $request, int $addressId)
    {
        $deleted = DB::table('user_addresses')
            ->where('id', $addressId)
            ->where('user_id', $request->user()->id)
            ->delete();

        if (!$deleted) abort(404, 'Address not found.');

        return response()->json(['message' => 'Address deleted.']);
    }

    private function validateAddress(Request $request): array
    {
        return $request->validate([
            'label' => 'required|string|max:40',
            'recipient_name' => 'required|string|max:150',
            'phone' => 'required|string|max:20',
            'address_line' => 'required|string|max:500',
            'landmark' => 'nullable|string|max:200',
            'city' => 'required|string|max:120',
            'state' => 'nullable|string|max:120',
            'pincode' => 'required|string|max:15',
            'is_default' => 'sometimes|boolean',
        ]);
    }

    public function wishlist(Request $request)
    {
        $items = DB::table('wishlist_items')
            ->join('products', 'wishlist_items.product_id', '=', 'products.id')
            ->where('wishlist_items.user_id', $request->user()->id)
            ->select(
                'wishlist_items.id',
                'products.id as product_id',
                'products.product_name',
                'products.product_image',
                'products.description',
                'products.branch_code',
                'wishlist_items.created_at'
            )
            ->latest('wishlist_items.id')
            ->get();

        return response()->json(['data' => $items]);
    }

    public function addWishlistItem(Request $request)
    {
        $data = $request->validate([
            'product_id' => 'required|integer|exists:products,id',
        ]);

        DB::table('wishlist_items')->updateOrInsert(
            ['user_id' => $request->user()->id, 'product_id' => $data['product_id']],
            ['created_at' => now(), 'updated_at' => now()]
        );

        return response()->json(['message' => 'Added to wishlist.'], 201);
    }

    public function deleteWishlistItem(Request $request, int $productId)
    {
        $deleted = DB::table('wishlist_items')
            ->where('user_id', $request->user()->id)
            ->where('product_id', $productId)
            ->delete();

        if (!$deleted) abort(404, 'Wishlist item not found.');

        return response()->json(['message' => 'Removed from wishlist.']);
    }

    public function payments(Request $request)
    {
        $payments = Payment::with('order:id,order_number,status')
            ->where('user_id', $request->user()->id)
            ->latest('id')
            ->get([
                'id',
                'order_id',
                'gateway',
                'gateway_payment_id',
                'method',
                'amount',
                'currency',
                'status',
                'created_at',
            ]);

        return response()->json(['data' => $payments]);
    }

    public function coupons()
    {
        $coupons = DB::table('coupons')
            ->where('is_active', true)
            ->where(function ($query) {
                $query->whereNull('starts_at')->orWhere('starts_at', '<=', now());
            })
            ->where(function ($query) {
                $query->whereNull('expires_at')->orWhere('expires_at', '>=', now());
            })
            ->orderBy('expires_at')
            ->get([
                'id',
                'code',
                'title',
                'description',
                'discount_type',
                'discount_value',
                'minimum_order_amount',
                'expires_at',
            ]);

        return response()->json(['data' => $coupons]);
    }

    public function reviews(Request $request)
    {
        $reviews = DB::table('product_reviews')
            ->join('products', 'product_reviews.product_id', '=', 'products.id')
            ->where('product_reviews.user_id', $request->user()->id)
            ->select(
                'product_reviews.id',
                'product_reviews.order_id',
                'product_reviews.product_id',
                'product_reviews.rating',
                'product_reviews.comment',
                'product_reviews.created_at',
                'products.product_name'
            )
            ->latest('product_reviews.id')
            ->get();

        return response()->json(['data' => $reviews]);
    }

    public function storeReview(Request $request)
    {
        $data = $request->validate([
            'order_id' => 'required|integer|exists:orders,id',
            'product_id' => 'required|integer|exists:products,id',
            'rating' => 'required|integer|min:1|max:5',
            'comment' => 'nullable|string|max:2000',
        ]);
        $userId = $request->user()->id;

        $isEligible = Order::where('id', $data['order_id'])
            ->where('user_id', $userId)
            ->where('status', 'delivered')
            ->whereHas('items', fn ($query) => $query->where('product_id', $data['product_id']))
            ->exists();

        if (!$isEligible) {
            return response()->json([
                'message' => 'Reviews are available only for products in your delivered orders.',
            ], 422);
        }

        DB::table('product_reviews')->updateOrInsert(
            [
                'user_id' => $userId,
                'order_id' => $data['order_id'],
                'product_id' => $data['product_id'],
            ],
            [
                'rating' => $data['rating'],
                'comment' => $data['comment'] ?? null,
                'created_at' => now(),
                'updated_at' => now(),
            ]
        );

        return response()->json(['message' => 'Review saved.'], 201);
    }

    public function notifications(Request $request)
    {
        $orders = Order::where('user_id', $request->user()->id)
            ->latest('updated_at')
            ->limit(50)
            ->get(['id', 'order_number', 'status', 'payment_status', 'updated_at']);

        $notifications = $orders->map(fn (Order $order) => [
            'id' => 'order-'.$order->id,
            'title' => 'Order '.$order->order_number,
            'message' => 'Order status: '.str_replace('_', ' ', $order->status)
                .' · Payment: '.str_replace('_', ' ', $order->payment_status),
            'created_at' => $order->updated_at,
        ]);

        return response()->json(['data' => $notifications]);
    }

    public function supportTickets(Request $request)
    {
        return response()->json([
            'data' => DB::table('support_tickets')
                ->where('user_id', $request->user()->id)
                ->latest('id')
                ->get(),
        ]);
    }

    public function storeSupportTicket(Request $request)
    {
        $data = $request->validate([
            'order_id' => 'nullable|integer|exists:orders,id',
            'subject' => 'required|string|max:180',
            'message' => 'required|string|max:5000',
        ]);
        $userId = $request->user()->id;

        if (!empty($data['order_id']) && !Order::where('id', $data['order_id'])->where('user_id', $userId)->exists()) {
            return response()->json(['message' => 'Order not found.'], 404);
        }

        $ticketId = DB::table('support_tickets')->insertGetId([
            ...$data,
            'user_id' => $userId,
            'status' => 'open',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return response()->json([
            'message' => 'Support request submitted.',
            'data' => DB::table('support_tickets')->where('id', $ticketId)->first(),
        ], 201);
    }
}
