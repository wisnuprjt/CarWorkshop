<?php

namespace App\Http\Resources\Api\V1;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ComplaintInspectionReviewResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'complaint_id' => $this->complaint_id,
            'inspection_id' => $this->inspection_id,
            'result' => $this->result->value,
            'notes' => $this->notes,
            'reviewed_at' => $this->reviewed_at?->toISOString(),
            'reviewed_by' => $this->whenLoaded('reviewedBy', fn () => [
                'id' => $this->reviewedBy->id,
                'name' => $this->reviewedBy->name,
            ]),
            'inspection' => $this->whenLoaded('inspection', fn () => [
                'id' => $this->inspection->id,
                'result' => $this->inspection->result->value,
                'inspected_at' => $this->inspection->inspected_at?->toISOString(),
            ]),
        ];
    }
}
