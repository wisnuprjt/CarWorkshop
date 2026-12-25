<?php

namespace App\Http\Requests\Api\V1\Admin;

use App\Enums\UserRole;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ListVehiclesRequest extends FormRequest
{
    public function authorize(): bool { return true; }

    protected function prepareForValidation(): void
    {
        if (is_string($this->license_plate)) {
            $this->merge(['license_plate' => strtoupper(trim($this->license_plate))]);
        }
    }

    public function rules(): array
    {
        return [
            'search' => ['sometimes', 'nullable', 'string', 'max:100'],
            'owner_id' => ['sometimes', 'integer', Rule::exists('users', 'id')->where(fn ($query) => $query->where('role', UserRole::CAR_OWNER->value))],
            'license_plate' => ['sometimes', 'nullable', 'string', 'max:20'],
            'brand' => ['sometimes', 'nullable', 'string', 'max:100'],
            'page' => ['sometimes', 'integer', 'min:1'],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ];
    }
}
