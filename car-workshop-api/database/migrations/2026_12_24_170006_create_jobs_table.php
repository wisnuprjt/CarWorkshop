<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('jobs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('repair_order_id')->constrained('repair_orders')->restrictOnDelete();
            $table->unsignedBigInteger('repair_item_id')->nullable();
            $table->unsignedBigInteger('complaint_id')->nullable();
            $table->foreignId('created_by_id')->constrained('users')->restrictOnDelete();
            $table->string('job_code', 40)->unique();
            $table->string('job_type', 20);
            $table->string('title', 150);
            $table->text('description')->nullable();
            $table->string('status', 30)->default('pending');
            $table->timestamp('started_at')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->timestamps();

            // One regular Job at most per Repair Item. NULL is allowed for Rework Jobs.
            $table->unique('repair_item_id', 'jobs_repair_item_unique');

            // Composite FKs ensure the source belongs to the same Repair Order.
            $table->foreign(['repair_item_id', 'repair_order_id'], 'jobs_repair_item_order_fk')
                ->references(['id', 'repair_order_id'])
                ->on('repair_items')
                ->restrictOnDelete();

            $table->foreign(['complaint_id', 'repair_order_id'], 'jobs_complaint_order_fk')
                ->references(['id', 'repair_order_id'])
                ->on('complaints')
                ->restrictOnDelete();

            $table->index(['repair_order_id', 'status'], 'jobs_order_status_idx');
            $table->index(['job_type', 'status'], 'jobs_type_status_idx');
        });

        // MySQL 8.0.16+ enforces CHECK constraints. SQLite test databases rely on
        // the corresponding Laravel Service Layer validation for portability.
        if (DB::getDriverName() === 'mysql') {
            DB::statement("ALTER TABLE jobs ADD CONSTRAINT jobs_source_type_chk CHECK (\n                (job_type = 'regular' AND repair_item_id IS NOT NULL AND complaint_id IS NULL)\n                OR\n                (job_type = 'rework' AND repair_item_id IS NULL AND complaint_id IS NOT NULL)\n            )");
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('jobs');
    }
};
