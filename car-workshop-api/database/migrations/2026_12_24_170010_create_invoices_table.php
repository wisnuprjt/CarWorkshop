<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('invoices', function (Blueprint $table) {
            $table->id();
            $table->foreignId('repair_order_id')->constrained('repair_orders')->restrictOnDelete();
            $table->unique('repair_order_id', 'invoices_repair_order_unique');
            $table->string('invoice_number', 40)->unique();
            $table->decimal('subtotal', 15, 2);
            $table->decimal('total', 15, 2);
            $table->string('status', 20)->default('issued');
            $table->timestamp('issued_at');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('invoices');
    }
};
