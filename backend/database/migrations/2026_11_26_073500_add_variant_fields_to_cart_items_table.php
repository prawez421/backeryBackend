<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('cart_items', 'purchase_item_id')) {
            Schema::table('cart_items', function (Blueprint $table) {
                $table->foreignId('purchase_item_id')
                    ->nullable()
                    ->after('product_id')
                    ->constrained('purchase_items')
                    ->nullOnDelete();
            });
        }

        if (! Schema::hasColumn('cart_items', 'cake_message')) {
            Schema::table('cart_items', function (Blueprint $table) {
                $table->string('cake_message', 25)->default('')->after('price');
            });
        }

        DB::table('cart_items')
            ->whereNull('purchase_item_id')
            ->orderBy('id')
            ->chunkById(100, function ($items) {
                foreach ($items as $item) {
                    $purchaseItemId = DB::table('purchase_items')
                        ->where('product_id', $item->product_id)
                        ->orderByDesc('id')
                        ->value('id');

                    if ($purchaseItemId !== null) {
                        DB::table('cart_items')
                            ->where('id', $item->id)
                            ->update(['purchase_item_id' => $purchaseItemId]);
                    }
                }
            });

        if (! Schema::hasIndex('cart_items', 'cart_items_cart_id_index')) {
            Schema::table('cart_items', function (Blueprint $table) {
                $table->index('cart_id', 'cart_items_cart_id_index');
            });
        }

        if (Schema::hasIndex('cart_items', 'cart_items_cart_id_product_id_unique')) {
            Schema::table('cart_items', function (Blueprint $table) {
                $table->dropUnique('cart_items_cart_id_product_id_unique');
            });
        }

        if (! Schema::hasIndex('cart_items', 'cart_items_cart_variant_message_unique')) {
            Schema::table('cart_items', function (Blueprint $table) {
                $table->unique(
                    ['cart_id', 'purchase_item_id', 'cake_message'],
                    'cart_items_cart_variant_message_unique'
                );
            });
        }
    }

    public function down(): void
    {
        $hasDuplicateProducts = DB::table('cart_items')
            ->select('cart_id', 'product_id')
            ->groupBy('cart_id', 'product_id')
            ->havingRaw('COUNT(*) > 1')
            ->exists();

        if ($hasDuplicateProducts) {
            throw new RuntimeException(
                'Cannot roll back cart variant fields while a cart contains multiple variants of one product.'
            );
        }

        if (Schema::hasIndex('cart_items', 'cart_items_cart_variant_message_unique')) {
            Schema::table('cart_items', function (Blueprint $table) {
                $table->dropUnique('cart_items_cart_variant_message_unique');
            });
        }

        if (Schema::hasColumn('cart_items', 'purchase_item_id')) {
            Schema::table('cart_items', function (Blueprint $table) {
                $table->dropForeign(['purchase_item_id']);
                $table->dropColumn(['purchase_item_id', 'cake_message']);
            });
        }

        if (! Schema::hasIndex('cart_items', 'cart_items_cart_id_product_id_unique')) {
            Schema::table('cart_items', function (Blueprint $table) {
                $table->unique(['cart_id', 'product_id']);
            });
        }

        if (Schema::hasIndex('cart_items', 'cart_items_cart_id_index')) {
            Schema::table('cart_items', function (Blueprint $table) {
                $table->dropIndex('cart_items_cart_id_index');
            });
        }
    }
};
