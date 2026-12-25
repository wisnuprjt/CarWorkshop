<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('complaint_inspection_reviews', function (Blueprint $table) {
            $table->id();
            $table->foreignId('complaint_id')->constrained('complaints')->restrictOnDelete();
            $table->foreignId('inspection_id')->constrained('inspections')->restrictOnDelete();
            $table->foreignId('reviewed_by_id')->constrained('users')->restrictOnDelete();
            $table->string('result', 20);
            $table->text('notes')->nullable();
            $table->timestamp('reviewed_at');
            $table->timestamps();

            $table->unique(['complaint_id', 'inspection_id'], 'complaint_reviews_complaint_inspection_unique');
            $table->index('inspection_id', 'complaint_reviews_inspection_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('complaint_inspection_reviews');
    }
};
