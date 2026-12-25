<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('inspections', function (Blueprint $table) {
            $table->id();
            $table->foreignId('repair_order_id')->constrained('repair_orders')->restrictOnDelete();
            $table->foreignId('inspected_by_id')->constrained('users')->restrictOnDelete();
            $table->string('result', 30);
            $table->text('notes')->nullable();
            $table->timestamp('inspected_at');
            $table->timestamps();

            $table->index(['repair_order_id', 'inspected_at'], 'inspections_order_inspected_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('inspections');
    }
};
