<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('payments', function (Blueprint $table) {
            $table->unsignedBigInteger('order_id')->nullable()->change();
            $table->json('checkout_data')->nullable();
            $table->json('cart_snapshot')->nullable();
        });
    }

    public function down(): void
    {
        if (DB::table('payments')->whereNull('order_id')->exists()) {
            throw new RuntimeException(
                'Cannot roll back checkout payment data while unpaid checkout attempts exist.'
            );
        }

        Schema::table('payments', function (Blueprint $table) {
            $table->dropColumn(['checkout_data', 'cart_snapshot']);
            $table->unsignedBigInteger('order_id')->nullable(false)->change();
        });
    }
};
