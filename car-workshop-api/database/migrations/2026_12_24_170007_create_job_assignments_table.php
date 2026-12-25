<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('job_assignments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('job_id')->constrained('jobs')->restrictOnDelete();
            $table->foreignId('mechanic_id')->constrained('users')->restrictOnDelete();
            $table->foreignId('assigned_by_id')->constrained('users')->restrictOnDelete();
            $table->unsignedSmallInteger('assignment_round')->default(1);
            $table->string('status', 30)->default('assigned');
            $table->timestamp('assigned_at')->useCurrent();
            $table->timestamp('started_at')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->timestamp('revoked_at')->nullable();
            $table->foreignId('revoked_by_id')->nullable()->constrained('users')->nullOnDelete();
            $table->text('revocation_reason')->nullable();
            $table->timestamps();

            $table->unique(
                ['job_id', 'mechanic_id', 'assignment_round'],
                'job_assignments_job_mechanic_round_unique'
            );
            $table->index(['mechanic_id', 'status'], 'job_assignments_mechanic_status_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('job_assignments');
    }
};
