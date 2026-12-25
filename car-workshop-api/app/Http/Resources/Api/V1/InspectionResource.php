<?php

namespace App\Http\Resources\Api\V1;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class InspectionResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'repair_order_id' => $this->repair_order_id,
            'result' => $this->result->value,
            'notes' => $this->notes,
            'inspected_at' => $this->inspected_at?->toISOString(),
            'inspected_by' => $this->whenLoaded('inspectedBy', fn () => [
                'id' => $this->inspectedBy->id,
                'name' => $this->inspectedBy->name,
            ]),
            'complaint_reviews' => ComplaintInspectionReviewResource::collection($this->whenLoaded('complaintReviews')),
        ];
    }
}
