<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('repair_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('repair_order_id')->constrained('repair_orders')->restrictOnDelete();
            $table->foreignId('service_id')->constrained('services')->restrictOnDelete();
            $table->string('service_name_snapshot', 150);
            $table->text('description_snapshot')->nullable();
            $table->decimal('unit_price_snapshot', 15, 2);
            $table->unsignedInteger('quantity');
            $table->decimal('subtotal', 15, 2);
            $table->text('notes')->nullable();
            $table->timestamps();

            // Supports the composite FK from jobs to guarantee same Repair Order.
            $table->unique(['id', 'repair_order_id'], 'repair_items_id_order_unique');
            $table->index(['repair_order_id', 'service_id'], 'repair_items_order_service_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('repair_items');
    }
};
