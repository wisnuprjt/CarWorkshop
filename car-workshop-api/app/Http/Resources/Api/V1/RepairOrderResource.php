<?php

namespace App\Http\Resources\Api\V1;

use App\Support\Money;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class RepairOrderResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $status = $this->status instanceof \BackedEnum ? $this->status->value : $this->status;

        return [
            'id' => $this->id,
            'code' => $this->code,
            'status' => $status,
            'diagnosis' => $this->diagnosis,
            'received_at' => $this->received_at?->toISOString(),
            'proposal_submitted_at' => $this->proposal_submitted_at?->toISOString(),
            'approved_at' => $this->approved_at?->toISOString(),
            'rejected_at' => $this->rejected_at?->toISOString(),
            'completed_at' => $this->completed_at?->toISOString(),
            'cancelled_at' => $this->cancelled_at?->toISOString(),
            'vehicle' => $this->whenLoaded('vehicle', fn () => [
                'id' => $this->vehicle->id,
                'license_plate' => $this->vehicle->license_plate,
                'brand' => $this->vehicle->brand,
                'model' => $this->vehicle->model,
                'production_year' => $this->vehicle->production_year,
                'color' => $this->vehicle->color,
                'owner' => $this->whenLoadedRelation($this->vehicle, 'owner', fn () => [
                    'id' => $this->vehicle->owner->id,
                    'name' => $this->vehicle->owner->name,
                    'email' => $this->vehicle->owner->email,
                ]),
            ]),
            'created_by' => $this->whenLoaded('createdBy', fn () => [
                'id' => $this->createdBy->id,
                'name' => $this->createdBy->name,
                'email' => $this->createdBy->email,
            ]),
            'repair_items' => RepairItemResource::collection($this->whenLoaded('repairItems')),
            'proposal_total' => $this->whenLoaded('repairItems', fn () => Money::fromCents(
                $this->repairItems->sum(fn ($item) => Money::toCents((string) $item->subtotal))
            )),
            'jobs' => $this->whenLoaded('jobs', fn () => $this->jobs->map(fn ($job) => [
                'id' => $job->id,
                'job_code' => $job->job_code,
                'job_type' => $job->job_type instanceof \BackedEnum ? $job->job_type->value : $job->job_type,
                'title' => $job->title,
                'status' => $job->status instanceof \BackedEnum ? $job->status->value : $job->status,
            ])->values()),
            'inspections' => $this->whenLoaded('inspections', fn () => $this->inspections->map(fn ($inspection) => [
                'id' => $inspection->id,
                'result' => $inspection->result instanceof \BackedEnum ? $inspection->result->value : $inspection->result,
                'inspected_at' => $inspection->inspected_at?->toISOString(),
            ])->values()),
            'complaints' => $this->whenLoaded('complaints', fn () => $this->complaints->map(fn ($complaint) => [
                'id' => $complaint->id,
                'complaint_code' => $complaint->complaint_code,
                'description' => $complaint->description,
                'status' => $complaint->status instanceof \BackedEnum ? $complaint->status->value : $complaint->status,
            ])->values()),
            'status_histories' => $this->whenLoaded('statusHistories', fn () => $this->statusHistories->map(fn ($history) => [
                'id' => $history->id,
                'from_status' => $history->from_status?->value,
                'to_status' => $history->to_status?->value,
                'notes' => $history->notes,
                'changed_at' => $history->changed_at?->toISOString(),
                'changed_by' => $history->changedBy ? [
                    'id' => $history->changedBy->id,
                    'name' => $history->changedBy->name,
                ] : null,
            ])->values()),
            'created_at' => $this->created_at?->toISOString(),
            'updated_at' => $this->updated_at?->toISOString(),
        ];
    }

    private function whenLoadedRelation(object $model, string $relation, callable $callback): mixed
    {
        return $model->relationLoaded($relation) ? $callback() : null;
    }
}
