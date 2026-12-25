<?php

namespace App\Models;

use App\Enums\RepairOrderStatus;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class RepairOrderStatusHistory extends Model
{
    public const UPDATED_AT = null;

    protected $fillable = [
        'repair_order_id',
        'changed_by_id',
        'from_status',
        'to_status',
        'notes',
        'changed_at',
    ];

    protected $casts = [
        'from_status' => RepairOrderStatus::class,
        'to_status' => RepairOrderStatus::class,
        'changed_at' => 'datetime',
    ];

    public function repairOrder(): BelongsTo
    {
        return $this->belongsTo(RepairOrder::class);
    }

    public function changedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'changed_by_id');
    }
}
