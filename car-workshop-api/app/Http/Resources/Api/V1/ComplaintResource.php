<?php

namespace App\Http\Resources\Api\V1;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ComplaintResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'repair_order_id' => $this->repair_order_id,
            'complaint_code' => $this->complaint_code,
            'description' => $this->description,
            'status' => $this->status->value,
            'resolved_at' => $this->resolved_at?->toISOString(),
            'reported_at' => $this->created_at?->toISOString(),
            'rework_jobs' => $this->whenLoaded('jobs', fn () => $this->jobs->map(fn ($job) => [
                'id' => $job->id,
                'job_code' => $job->job_code,
                'title' => $job->title,
                'status' => $job->status->value,
            ])->values()),
            'reviews' => ComplaintInspectionReviewResource::collection($this->whenLoaded('inspectionReviews')),
        ];
    }
}
