<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('complaints', function (Blueprint $table) {
            $table->id();
            $table->foreignId('repair_order_id')->constrained('repair_orders')->restrictOnDelete();
            $table->foreignId('reported_by_id')->constrained('users')->restrictOnDelete();
            $table->string('complaint_code', 40)->unique();
            $table->text('description');
            $table->string('status', 40)->default('open');
            $table->timestamp('resolved_at')->nullable();
            $table->timestamps();

            // Supports the composite FK from jobs to guarantee same Repair Order.
            $table->unique(['id', 'repair_order_id'], 'complaints_id_order_unique');
            $table->index(['repair_order_id', 'status'], 'complaints_order_status_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('complaints');
    }
};
