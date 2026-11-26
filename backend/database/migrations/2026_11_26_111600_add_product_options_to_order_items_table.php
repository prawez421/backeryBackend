<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('order_items', function (Blueprint $table) {
            if (! Schema::hasColumn('order_items', 'purchase_item_id')) {
                $table->foreignId('purchase_item_id')
                    ->nullable()
                    ->after('product_id')
                    ->constrained('purchase_items')
                    ->nullOnDelete();
            }

            if (! Schema::hasColumn('order_items', 'cake_message')) {
                $table->string('cake_message', 25)
                    ->default('')
                    ->after('product_name');
            }
        });
    }

    public function down(): void
    {
        Schema::table('order_items', function (Blueprint $table) {
            if (Schema::hasColumn('order_items', 'purchase_item_id')) {
                $table->dropForeign(['purchase_item_id']);
                $table->dropColumn('purchase_item_id');
            }

            if (Schema::hasColumn('order_items', 'cake_message')) {
                $table->dropColumn('cake_message');
            }
        });
    }
};
