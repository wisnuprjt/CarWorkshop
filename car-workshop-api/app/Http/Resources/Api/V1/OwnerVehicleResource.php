<?php

namespace App\Http\Resources\Api\V1;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class OwnerVehicleResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'license_plate' => $this->license_plate,
            'brand' => $this->brand,
            'model' => $this->model,
            'production_year' => $this->production_year,
            'color' => $this->color,
            'repair_orders_count' => $this->when(isset($this->repair_orders_count), $this->repair_orders_count),
            'repair_orders' => $this->whenLoaded('repairOrders', fn () => $this->repairOrders->map(fn ($ro) => [
                'id' => $ro->id,
                'code' => $ro->code,
                'status' => $ro->status->value,
                'received_at' => $ro->received_at?->toISOString(),
                'completed_at' => $ro->completed_at?->toISOString(),
            ])->values()),
            'created_at' => $this->created_at?->toISOString(),
        ];
    }
}
