<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('pincodes', function (Blueprint $table) {
            $table->string('district', 100)->nullable()->after('area');
        });
    }

    public function down(): void
    {
        Schema::table('pincodes', function (Blueprint $table) {
            $table->dropColumn('district');
        });
    }
};
