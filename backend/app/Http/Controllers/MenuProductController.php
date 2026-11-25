<?php

namespace App\Http\Controllers;

use App\Models\Product;
use App\Models\PurchaseItem;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class MenuProductController extends Controller
{
    /**
     * PUBLIC MENU PRODUCTS
     */
    public function menuproducts(Request $request): JsonResponse
    {
        $products = Product::query()
            ->where('status', 'Active')
            ->with([
                'category:id,category_name',
                'subCategory:id,sub_category_name',
                'brand:id,brand_name',
                'purchaseItems' => function ($query) {
                    $query->orderByDesc('id');
                },
            ])
            ->orderBy('product_name', 'asc')
            ->get();

        $menuProducts = $products->map(
            fn (Product $product) => $this->formatMenuProduct($product)
        );

        return response()->json([
            'success' => true,
            'message' => 'Menu products fetched successfully.',
            'data' => $menuProducts,
        ], 200);
    }

    /**
     * SINGLE PRODUCT DETAILS
     */
    public function show(int $id): JsonResponse
    {
        $product = Product::query()
            ->where('status', 'Active')
            ->with([
                'category:id,category_name',
                'subCategory:id,sub_category_name',
                'brand:id,brand_name',
                'purchaseItems' => function ($query) {
                    $query->orderByDesc('id');
                },
            ])
            ->find($id);

        // Product not found
        if (! $product) {
            return response()->json([
                'success' => false,
                'message' => 'Product not found.',
                'data' => null,
            ], 404);
        }

        return response()->json([
            'success' => true,
            'message' => 'Product details fetched successfully.',
            'data' => $this->formatMenuProduct($product),
        ], 200);
    }

    private function formatMenuProduct(Product $product): array
    {
        $productStock = $this->getProductStock($product);
        $purchaseItems = $product->purchaseItems
            ->map(fn (PurchaseItem $item) => $this->calculatePriceData($item, $productStock))
            ->values();

        return [
            'id' => $product->id,
            'unique_id' => $product->unique_id,
            'branch_code' => $product->branch_code,
            'product_name' => $product->product_name,
            'category_id' => $product->category_id,
            'sub_category_id' => $product->sub_category_id,
            'product_image' => $product->product_image,
            'product_images' => $product->product_images,
            'description' => $product->description,
            'category' => $product->category
                ? [
                    'id' => $product->category->id,
                    'category_name' => $product->category->category_name,
                ]
                : null,
            'sub_category' => $product->subCategory
                ? [
                    'id' => $product->subCategory->id,
                    'sub_category_name' => $product->subCategory->sub_category_name,
                ]
                : null,
            'brand' => $product->brand
                ? ['brand_name' => $product->brand->brand_name]
                : null,
            'stock' => $productStock,
            'purchase_items' => $purchaseItems,
        ];
    }

    /**
     * GET PRODUCT STOCK
     *
     * Note:
     * Adjust the stock fields according to your actual database.
     */
    private function getProductStock(Product $product): ?int
    {
        $stock = $product->current_stock
            ?? $product->stock_quantity
            ?? $product->stock
            ?? null;

        if ($stock === null) {
            return null;
        }

        return max(0, (int) $stock);
    }

    /**
     * CALCULATE PRICE, DISCOUNT AND STOCK
     *
     * All calculations are handled by backend.
     */
    private function calculatePriceData(PurchaseItem $item, ?int $productStock): array
    {
        // Selling price
        $sellingPrice = max(
            0,
            (float) ($item->selling_price ?? 0)
        );

        // MRP
        $mrp = max(
            0,
            (float) ($item->mrp ?? 0)
        );

        // Discount amount
        $discountAmount = max(
            0,
            $mrp - $sellingPrice
        );

        // Discount percentage
        $discountPercent = ($mrp > 0 && $sellingPrice < $mrp)
            ? (int) round(($discountAmount / $mrp) * 100)
            : 0;

        // Variant stock
        $variantStock = $item->stock
            ?? $item->current_stock
            ?? $item->stock_quantity
            ?? $productStock;

        // Normalize stock
        $stock = $variantStock !== null
            ? max(0, (int) $variantStock)
            : null;

        // Product availability
        $isAvailable = $sellingPrice > 0
            && ($stock === null || $stock > 0);

        // Maximum order quantity
        $maxQuantity = $stock !== null
            ? min($stock, 20)
            : 20;

        return [
            'id' => $item->id,
            'selling_price' => round($sellingPrice, 2),
            'mrp' => round($mrp, 2),
            'discount_amount' => round($discountAmount, 2),
            'discount_percent' => $discountPercent,
            'stock' => $stock,
            'is_available' => $isAvailable,
            'max_quantity' => $maxQuantity,
            'selected_attributes' => $item->selected_attributes,
        ];
    }
}
