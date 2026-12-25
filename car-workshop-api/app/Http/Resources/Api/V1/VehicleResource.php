<?php

namespace App\Http\Resources\Api\V1;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class VehicleResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'owner_id' => $this->owner_id,
            'license_plate' => $this->license_plate,
            'brand' => $this->brand,
            'model' => $this->model,
            'production_year' => $this->production_year,
            'color' => $this->color,
            'owner' => $this->whenLoaded('owner', fn () => [
                'id' => $this->owner->id,
                'name' => $this->owner->name,
                'email' => $this->owner->email,
                'is_active' => (bool) $this->owner->is_active,
            ]),
            'repair_orders_count' => $this->when(isset($this->repair_orders_count), $this->repair_orders_count),
            'repair_orders' => $this->whenLoaded('repairOrders', fn () => $this->repairOrders->map(fn ($repairOrder) => [
                'id' => $repairOrder->id,
                'code' => $repairOrder->code,
                'status' => $repairOrder->status,
                'received_at' => $repairOrder->received_at?->toISOString(),
            ])->values()),
            'created_at' => $this->created_at?->toISOString(),
            'updated_at' => $this->updated_at?->toISOString(),
        ];
    }
}
