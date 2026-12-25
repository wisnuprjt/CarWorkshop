<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('repair_orders', function (Blueprint $table) {
            $table->id();
            $table->string('code', 40)->unique();
            $table->foreignId('vehicle_id')->constrained('vehicles')->restrictOnDelete();
            $table->foreignId('created_by_id')->constrained('users')->restrictOnDelete();
            $table->string('status', 40)->default('pending_diagnosis');
            $table->text('diagnosis')->nullable();
            $table->timestamp('received_at');
            $table->timestamp('proposal_submitted_at')->nullable();
            $table->timestamp('approved_at')->nullable();
            $table->timestamp('rejected_at')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->timestamp('cancelled_at')->nullable();
            $table->timestamps();

            $table->index(['status', 'received_at'], 'repair_orders_status_received_idx');
            $table->index(['vehicle_id', 'received_at'], 'repair_orders_vehicle_received_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('repair_orders');
    }
};
