<?php

namespace App\Http\Resources\Api\V1;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class RepairItemResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'repair_order_id' => $this->repair_order_id,
            'service_id' => $this->service_id,
            'service_name' => $this->service_name_snapshot,
            'description' => $this->description_snapshot,
            'unit_price' => (string) $this->unit_price_snapshot,
            'quantity' => (int) $this->quantity,
            'subtotal' => (string) $this->subtotal,
            'notes' => $this->notes,
            'service' => $this->whenLoaded('service', fn () => [
                'id' => $this->service->id,
                'name' => $this->service->name,
                'is_active' => (bool) $this->service->is_active,
            ]),
            'created_at' => $this->created_at?->toISOString(),
            'updated_at' => $this->updated_at?->toISOString(),
        ];
    }
}
