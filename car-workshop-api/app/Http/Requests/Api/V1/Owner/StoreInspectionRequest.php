<?php

namespace App\Http\Requests\Api\V1\Owner;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreInspectionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null && $this->user()->role->value === 'car_owner';
    }

    public function rules(): array
    {
        return [
            'notes' => ['sometimes', 'nullable', 'string', 'max:5000'],
            'complaint_reviews' => ['sometimes', 'array'],
            'complaint_reviews.*.complaint_id' => ['required', 'integer', 'distinct'],
            'complaint_reviews.*.result' => ['required', Rule::in(['resolved', 'unresolved'])],
            'complaint_reviews.*.notes' => ['sometimes', 'nullable', 'string', 'max:5000'],
            'new_complaints' => ['sometimes', 'array'],
            'new_complaints.*.description' => ['required', 'string', 'min:3', 'max:5000'],
        ];
    }
}
