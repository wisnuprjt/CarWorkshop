<?php

namespace App\Http\Resources\Api\V1;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class MechanicResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'role' => 'mechanic',
            'is_active' => (bool) $this->is_active,
            'active_assignments_count' => $this->when(isset($this->active_assignments_count), $this->active_assignments_count),
            'total_assignments_count' => $this->when(isset($this->total_assignments_count), $this->total_assignments_count),
            'created_at' => $this->created_at?->toISOString(),
            'updated_at' => $this->updated_at?->toISOString(),
        ];
    }
}
