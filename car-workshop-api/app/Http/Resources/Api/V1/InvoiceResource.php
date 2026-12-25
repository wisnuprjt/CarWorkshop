<?php

namespace App\Http\Resources\Api\V1;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class InvoiceResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'invoice_number' => $this->invoice_number,
            'status' => $this->status->value,
            'subtotal' => (string) $this->subtotal,
            'total' => (string) $this->total,
            'issued_at' => $this->issued_at?->toISOString(),
            'repair_order' => $this->whenLoaded('repairOrder', fn () => [
                'id' => $this->repairOrder->id,
                'code' => $this->repairOrder->code,
                'status' => $this->repairOrder->status->value,
                'vehicle' => $this->repairOrder->vehicle ? [
                    'id' => $this->repairOrder->vehicle->id,
                    'license_plate' => $this->repairOrder->vehicle->license_plate,
                    'brand' => $this->repairOrder->vehicle->brand,
                    'model' => $this->repairOrder->vehicle->model,
                ] : null,
                'owner' => $this->repairOrder->vehicle?->owner ? [
                    'id' => $this->repairOrder->vehicle->owner->id,
                    'name' => $this->repairOrder->vehicle->owner->name,
                    'email' => $this->repairOrder->vehicle->owner->email,
                ] : null,
            ]),
            'items' => InvoiceItemResource::collection($this->whenLoaded('items')),
        ];
    }
}
