<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('repair_order_status_histories', function (Blueprint $table) {
            $table->id();
            $table->foreignId('repair_order_id')->constrained('repair_orders')->restrictOnDelete();
            $table->foreignId('changed_by_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('from_status', 40)->nullable();
            $table->string('to_status', 40);
            $table->text('notes')->nullable();
            $table->timestamp('changed_at');
            $table->timestamp('created_at')->useCurrent();

            $table->index(['repair_order_id', 'changed_at'], 'ro_status_histories_order_changed_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('repair_order_status_histories');
    }
};
