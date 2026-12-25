<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

class RepairItem extends Model
{
    use HasFactory;

    protected $fillable = [
        'repair_order_id',
        'service_id',
        'service_name_snapshot',
        'description_snapshot',
        'unit_price_snapshot',
        'quantity',
        'subtotal',
        'notes',
    ];

    protected $casts = [
        'unit_price_snapshot' => 'decimal:2',
        'quantity' => 'integer',
        'subtotal' => 'decimal:2',
    ];

    public function repairOrder(): BelongsTo
    {
        return $this->belongsTo(RepairOrder::class);
    }

    public function service(): BelongsTo
    {
        return $this->belongsTo(Service::class);
    }

    public function job(): HasOne
    {
        return $this->hasOne(Job::class);
    }

    public function invoiceItem(): HasOne
    {
        return $this->hasOne(InvoiceItem::class);
    }
}
