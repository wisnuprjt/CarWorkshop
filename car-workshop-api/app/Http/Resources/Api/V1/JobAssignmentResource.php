<?php

namespace App\Http\Resources\Api\V1;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class JobAssignmentResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'job_id' => $this->job_id,
            'mechanic' => $this->whenLoaded('mechanic', fn () => [
                'id' => $this->mechanic->id,
                'name' => $this->mechanic->name,
                'email' => $this->mechanic->email,
            ]),
            'assigned_by' => $this->whenLoaded('assignedBy', fn () => [
                'id' => $this->assignedBy->id,
                'name' => $this->assignedBy->name,
            ]),
            'assignment_round' => (int) $this->assignment_round,
            'status' => $this->status instanceof \BackedEnum ? $this->status->value : $this->status,
            'assigned_at' => $this->assigned_at?->toISOString(),
            'started_at' => $this->started_at?->toISOString(),
            'completed_at' => $this->completed_at?->toISOString(),
            'revoked_at' => $this->revoked_at?->toISOString(),
            'revocation_reason' => $this->revocation_reason,
            'revoked_by' => $this->whenLoaded('revokedBy', fn () => $this->revokedBy ? [
                'id' => $this->revokedBy->id,
                'name' => $this->revokedBy->name,
            ] : null),
            'created_at' => $this->created_at?->toISOString(),
            'updated_at' => $this->updated_at?->toISOString(),
        ];
    }
}
