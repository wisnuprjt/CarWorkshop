<?php

namespace App\Http\Requests\Api\V1\Admin;

use App\Enums\UserRole;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreVehicleRequest extends FormRequest
{
    public function authorize(): bool { return true; }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'license_plate' => is_string($this->license_plate) ? strtoupper(trim($this->license_plate)) : $this->license_plate,
            'brand' => is_string($this->brand) ? trim($this->brand) : $this->brand,
            'model' => is_string($this->model) ? trim($this->model) : $this->model,
        ]);
    }

    public function rules(): array
    {
        return [
            'owner_id' => ['required', 'integer', Rule::exists('users', 'id')->where(fn ($query) => $query->where('role', UserRole::CAR_OWNER->value)->where('is_active', true))],
            'license_plate' => ['required', 'string', 'max:20', 'unique:vehicles,license_plate'],
            'brand' => ['required', 'string', 'max:100'],
            'model' => ['required', 'string', 'max:100'],
            'production_year' => ['sometimes', 'nullable', 'integer', 'min:1886', 'max:' . (now()->year + 1)],
            'color' => ['sometimes', 'nullable', 'string', 'max:50'],
        ];
    }
}
