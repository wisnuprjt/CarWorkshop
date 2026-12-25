<?php

namespace App\Models;

use App\Enums\JobStatus;
use App\Enums\JobType;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Job extends Model
{
    use HasFactory;

    protected $fillable = [
        'repair_order_id',
        'repair_item_id',
        'complaint_id',
        'created_by_id',
        'job_code',
        'job_type',
        'title',
        'description',
        'status',
        'started_at',
        'completed_at',
    ];

    protected $casts = [
        'job_type' => JobType::class,
        'status' => JobStatus::class,
        'started_at' => 'datetime',
        'completed_at' => 'datetime',
    ];

    public function repairOrder(): BelongsTo
    {
        return $this->belongsTo(RepairOrder::class);
    }

    public function repairItem(): BelongsTo
    {
        return $this->belongsTo(RepairItem::class);
    }

    public function complaint(): BelongsTo
    {
        return $this->belongsTo(Complaint::class);
    }

    public function createdBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by_id');
    }

    public function assignments(): HasMany
    {
        return $this->hasMany(JobAssignment::class);
    }

    public function activeAssignments(): HasMany
    {
        return $this->hasMany(JobAssignment::class)->whereNull('revoked_at');
    }

    public function statusHistories(): HasMany
    {
        return $this->hasMany(JobStatusHistory::class);
    }
}
