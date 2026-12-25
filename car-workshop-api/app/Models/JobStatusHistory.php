<?php

namespace App\Models;

use App\Enums\JobStatus;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class JobStatusHistory extends Model
{
    public const UPDATED_AT = null;

    protected $fillable = [
        'job_id',
        'changed_by_id',
        'from_status',
        'to_status',
        'notes',
        'changed_at',
    ];

    protected $casts = [
        'from_status' => JobStatus::class,
        'to_status' => JobStatus::class,
        'changed_at' => 'datetime',
    ];

    public function job(): BelongsTo
    {
        return $this->belongsTo(Job::class);
    }

    public function changedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'changed_by_id');
    }
}
