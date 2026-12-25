<?php

namespace App\Models;

use App\Enums\ComplaintReviewResult;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ComplaintInspectionReview extends Model
{
    use HasFactory;

    protected $fillable = [
        'complaint_id',
        'inspection_id',
        'reviewed_by_id',
        'result',
        'notes',
        'reviewed_at',
    ];

    protected $casts = [
        'result' => ComplaintReviewResult::class,
        'reviewed_at' => 'datetime',
    ];

    public function complaint(): BelongsTo
    {
        return $this->belongsTo(Complaint::class);
    }

    public function inspection(): BelongsTo
    {
        return $this->belongsTo(Inspection::class);
    }

    public function reviewedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by_id');
    }
}
