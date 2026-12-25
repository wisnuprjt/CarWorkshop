<?php

namespace App\Http\Requests\Api\V1\Admin;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateRepairItemRequest extends FormRequest
{
    public function authorize(): bool { return true; }

    public function rules(): array
    {
        return [
            'service_id' => ['sometimes', 'required', 'integer', Rule::exists('services', 'id')->where(fn ($query) => $query->where('is_active', true))],
            'quantity' => ['sometimes', 'required', 'integer', 'min:1', 'max:100000'],
            'notes' => ['sometimes', 'nullable', 'string', 'max:5000'],
        ];
    }
}
