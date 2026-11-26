<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('orders', function (Blueprint $table) {
            $table->id();
            $table->string('order_number')->unique();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('cart_id')->nullable()->constrained('carts')->nullOnDelete();

            // Customer & Delivery Address
            $table->string('customer_name');
            $table->string('customer_phone', 20);
            $table->string('customer_email')->nullable();
            $table->text('address_line');
            $table->string('landmark')->nullable();
            $table->string('city');
            $table->string('pincode', 15);

            // Delivery Date & Slot
            $table->date('delivery_date');
            $table->string('delivery_slot')->nullable(); // e.g., "10:00 AM - 01:00 PM"
            $table->text('delivery_note')->nullable();

            // Payment
            $table->enum('payment_method', ['cod', 'online', 'upi'])->default('cod');
            $table->enum('payment_status', ['pending', 'paid', 'failed'])->default('pending');

            // Amounts
            $table->decimal('subtotal', 10, 2);
            $table->decimal('delivery_charge', 10, 2)->default(0);
            $table->decimal('discount', 10, 2)->default(0);
            $table->decimal('grand_total', 10, 2);

            // Order Status
            $table->enum('status', [
                'pending',
                'confirmed',
                'baking',
                'out_for_delivery',
                'delivered',
                'cancelled',
            ])->default('pending');

            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('orders');
    }
};