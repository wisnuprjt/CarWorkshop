<?php

namespace App\Models;

use App\Enums\InspectionResult;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Inspection extends Model
{
    use HasFactory;

    protected $fillable = [
        'repair_order_id',
        'inspected_by_id',
        'result',
        'notes',
        'inspected_at',
    ];

    protected $casts = [
        'result' => InspectionResult::class,
        'inspected_at' => 'datetime',
    ];

    public function repairOrder(): BelongsTo
    {
        return $this->belongsTo(RepairOrder::class);
    }

    public function inspectedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'inspected_by_id');
    }

    public function complaintReviews(): HasMany
    {
        return $this->hasMany(ComplaintInspectionReview::class);
    }
}
