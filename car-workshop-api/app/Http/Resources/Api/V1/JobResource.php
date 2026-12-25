<?php

namespace App\Http\Resources\Api\V1;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class JobResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'job_code' => $this->job_code,
            'job_type' => $this->job_type instanceof \BackedEnum ? $this->job_type->value : $this->job_type,
            'title' => $this->title,
            'description' => $this->description,
            'status' => $this->status instanceof \BackedEnum ? $this->status->value : $this->status,
            'started_at' => $this->started_at?->toISOString(),
            'completed_at' => $this->completed_at?->toISOString(),
            'repair_order' => $this->whenLoaded('repairOrder', fn () => [
                'id' => $this->repairOrder->id,
                'code' => $this->repairOrder->code,
                'status' => $this->repairOrder->status instanceof \BackedEnum ? $this->repairOrder->status->value : $this->repairOrder->status,
                'vehicle' => $this->repairOrder->relationLoaded('vehicle') ? [
                    'id' => $this->repairOrder->vehicle->id,
                    'license_plate' => $this->repairOrder->vehicle->license_plate,
                    'brand' => $this->repairOrder->vehicle->brand,
                    'model' => $this->repairOrder->vehicle->model,
                    'production_year' => $this->repairOrder->vehicle->production_year,
                    'color' => $this->repairOrder->vehicle->color,
                    'owner' => $this->repairOrder->vehicle->relationLoaded('owner') ? [
                        'id' => $this->repairOrder->vehicle->owner->id,
                        'name' => $this->repairOrder->vehicle->owner->name,
                    ] : null,
                ] : null,
            ]),
            'complaint' => $this->whenLoaded('complaint', fn () => $this->complaint ? [
                'id' => $this->complaint->id,
                'complaint_code' => $this->complaint->complaint_code,
                'description' => $this->complaint->description,
                'status' => $this->complaint->status instanceof \BackedEnum ? $this->complaint->status->value : $this->complaint->status,
            ] : null),
            'created_by' => $this->whenLoaded('createdBy', fn () => [
                'id' => $this->createdBy->id,
                'name' => $this->createdBy->name,
            ]),
            'assignments' => JobAssignmentResource::collection($this->whenLoaded('assignments')),
            'created_at' => $this->created_at?->toISOString(),
            'updated_at' => $this->updated_at?->toISOString(),
        ];
    }
}
