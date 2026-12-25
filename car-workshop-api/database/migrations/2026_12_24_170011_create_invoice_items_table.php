<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('invoice_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('invoice_id')->constrained('invoices')->restrictOnDelete();
            $table->foreignId('repair_item_id')->constrained('repair_items')->restrictOnDelete();
            $table->unique('repair_item_id', 'invoice_items_repair_item_unique');
            $table->string('description_snapshot', 150);
            $table->unsignedInteger('quantity');
            $table->decimal('unit_price', 15, 2);
            $table->decimal('line_total', 15, 2);
            $table->timestamps();

            $table->index('invoice_id', 'invoice_items_invoice_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('invoice_items');
    }
};
