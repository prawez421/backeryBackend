<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasColumn('pincodes', 'post_office')) {
            Schema::table('pincodes', function (Blueprint $table) {
                $table->dropColumn('post_office');
            });
        }
    }

    public function down(): void
    {
        if (!Schema::hasColumn('pincodes', 'post_office')) {
            Schema::table('pincodes', function (Blueprint $table) {
                $table->string('post_office', 150)->nullable()->after('district');
            });
        }
    }
};
