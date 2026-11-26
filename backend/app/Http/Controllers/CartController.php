<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\Cart;
use App\Models\CartItem;
use App\Models\Product;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class CartController extends Controller
{
    /**
     * Active cart nikalna ya naya banana (user_id ya session_id ke basis par)
     */
    private function getOrCreateActiveCart(Request $request): Cart
    {
        $user = $request->user('sanctum');
        $sessionId = trim((string) ($request->header('X-Session-Id') ?? $request->input('session_id') ?? ''));

        if ($user) {
            return DB::transaction(function () use ($user, $sessionId) {
                $userCart = Cart::firstOrCreate(
                    [
                        'user_id' => $user->id,
                        'status' => 'active',
                    ],
                    [
                        'session_id' => $sessionId !== '' ? $sessionId : null,
                    ]
                );

                // Agar guest session ka active cart bhi hai, toh uske items user cart me merge karein
                if ($sessionId !== '') {
                    $guestCart = Cart::where('session_id', $sessionId)
                        ->whereNull('user_id')
                        ->where('status', 'active')
                        ->with('items')
                        ->first();

                    if ($guestCart && $guestCart->id !== $userCart->id) {
                        foreach ($guestCart->items as $guestItem) {
                            $existing = $userCart->items()
                                ->where('purchase_item_id', $guestItem->purchase_item_id)
                                ->where('cake_message', $guestItem->cake_message)
                                ->first();

                            if ($existing) {
                                $existing->increment('quantity', (int) $guestItem->quantity);
                            } else {
                                $userCart->items()->create([
                                    'product_id' => $guestItem->product_id,
                                    'purchase_item_id' => $guestItem->purchase_item_id,
                                    'quantity' => max(1, (int) $guestItem->quantity),
                                    'price' => (float) $guestItem->price,
                                    'cake_message' => $guestItem->cake_message,
                                ]);
                            }
                        }

                        $guestCart->items()->delete();
                        $guestCart->update(['status' => 'converted']);
                    }
                }

                return $userCart->fresh(['items.product']);
            });
        }

        abort_if($sessionId === '', 422, 'Session ID is required for guest cart.');

        $guestCart = Cart::firstOrCreate(
            [
                'session_id' => $sessionId,
                'user_id' => null,
                'status' => 'active',
            ]
        );

        return $guestCart->fresh(['items.product']);
    }

    /**
     * Standard cart response format
     */
    private function cartResponse(Cart $cart, string $message = 'Cart fetched successfully')
    {
        $cart->unsetRelation('items');
        $cart->load('items.product.category', 'items.product.subCategory', 'items.product.unit');

        $totalItems = (int) $cart->items->sum('quantity');
        $totalAmount = round(
            (float) $cart->items->sum(fn ($item) => (int) $item->quantity * (float) $item->price),
            2
        );

        return response()->json([
            'status' => true,
            'message' => $message,
            'cart' => $cart,
            'total_items' => $totalItems,
            'total_amount' => $totalAmount,
        ]);
    }

    /**
     * Get Cart Items
     */
    public function index(Request $request)
    {
        $cart = $this->getOrCreateActiveCart($request);

        return $this->cartResponse($cart, 'Cart items loaded');
    }

    /**
     * Add to Cart
     */
    public function addItem(Request $request)
    {
        $data = $request->validate([
            'product_id' => 'required|integer|exists:products,id',
            'purchase_item_id' => 'nullable|integer|exists:purchase_items,id',
            'quantity' => 'nullable|integer|min:1',
            'cake_message' => 'nullable|string|max:25',
            'session_id' => 'nullable|string|max:255',
        ]);

        $quantity = (int) ($data['quantity'] ?? 1);
        $cakeMessage = trim((string) ($data['cake_message'] ?? ''));
        $product = Product::with([
            'purchaseItems' => fn ($query) => $query->orderByDesc('id'),
        ])->findOrFail((int) $data['product_id']);
        $purchaseItem = isset($data['purchase_item_id'])
            ? $product->purchaseItems->firstWhere('id', (int) $data['purchase_item_id'])
            : $product->purchaseItems->first();
        abort_if(
            ! $purchaseItem || (float) $purchaseItem->selling_price <= 0,
            422,
            'This product option is not available for purchase.'
        );
        $price = (float) $purchaseItem->selling_price;
        $cart = $this->getOrCreateActiveCart($request);

        DB::transaction(function () use ($cart, $purchaseItem, $quantity, $price, $cakeMessage) {
            $item = CartItem::where('cart_id', $cart->id)
                ->where('purchase_item_id', $purchaseItem->id)
                ->where('cake_message', $cakeMessage)
                ->first();

            if ($item) {
                $item->update([
                    'quantity' => (int) $item->quantity + $quantity,
                    'price' => $price,
                ]);
            } else {
                CartItem::create([
                    'cart_id' => $cart->id,
                    'product_id' => $purchaseItem->product_id,
                    'purchase_item_id' => $purchaseItem->id,
                    'quantity' => $quantity,
                    'price' => $price,
                    'cake_message' => $cakeMessage,
                ]);
            }
        });

        return $this->cartResponse($cart, 'Item added to cart');
    }

    /**
     * Update Quantity
     */
    public function updateQuantity(Request $request, string|int $itemId)
    {
        $data = $request->validate([
            'quantity' => 'required|integer|min:1',
        ]);

        $cart = $this->getOrCreateActiveCart($request);

        $item = CartItem::where('cart_id', $cart->id)
            ->where('id', $itemId)
            ->firstOrFail();

        $item->update([
            'quantity' => (int) $data['quantity'],
        ]);

        return $this->cartResponse($cart, 'Cart updated');
    }

    /**
     * Remove Item
     */
    public function removeItem(Request $request, string|int $itemId)
    {
        $cart = $this->getOrCreateActiveCart($request);

        $deleted = CartItem::where('cart_id', $cart->id)
            ->where('id', $itemId)
            ->delete();

        abort_if($deleted === 0, 404, 'Cart item not found.');

        return $this->cartResponse($cart, 'Item removed from cart');
    }

    /**
     * Clear Cart
     */
    public function clear(Request $request)
    {
        $cart = $this->getOrCreateActiveCart($request);
        $cart->items()->delete();

        return $this->cartResponse($cart, 'Cart cleared');
    }
}