<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('pincodes', function (Blueprint $table) {
            $table->id();
            $table->string('unique_id', 50)->unique();
            $table->string('branch_code', 50);
            $table->foreign('branch_code')
                ->references('branch_code')
                ->on('branches')
                ->cascadeOnUpdate()
                ->restrictOnDelete();
            $table->string('pincode', 6);
            $table->string('area', 150)->nullable();
            $table->string('city', 100);
            $table->string('state', 100);
            $table->enum('status', ['Active', 'Inactive'])->default('Active');
            $table->timestamps();
            $table->unique(['branch_code', 'pincode'], 'branch_pincode_unique');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('pincodes');
    }
};
