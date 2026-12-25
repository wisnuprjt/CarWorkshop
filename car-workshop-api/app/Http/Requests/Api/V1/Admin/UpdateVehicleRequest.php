<?php

namespace App\Http\Requests\Api\V1\Admin;

use App\Enums\UserRole;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateVehicleRequest extends FormRequest
{
    public function authorize(): bool { return true; }

    protected function prepareForValidation(): void
    {
        $normalized = [];

        if ($this->has('license_plate') && is_string($this->input('license_plate'))) {
            $normalized['license_plate'] = strtoupper(trim($this->input('license_plate')));
        }
        if ($this->has('brand') && is_string($this->input('brand'))) {
            $normalized['brand'] = trim($this->input('brand'));
        }
        if ($this->has('model') && is_string($this->input('model'))) {
            $normalized['model'] = trim($this->input('model'));
        }

        if ($normalized !== []) {
            $this->merge($normalized);
        }
    }

    public function rules(): array
    {
        return [
            'owner_id' => ['sometimes', 'required', 'integer', Rule::exists('users', 'id')->where(fn ($query) => $query->where('role', UserRole::CAR_OWNER->value)->where('is_active', true))],
            'license_plate' => ['sometimes', 'required', 'string', 'max:20', Rule::unique('vehicles', 'license_plate')->ignore($this->route('id'))],
            'brand' => ['sometimes', 'required', 'string', 'max:100'],
            'model' => ['sometimes', 'required', 'string', 'max:100'],
            'production_year' => ['sometimes', 'nullable', 'integer', 'min:1886', 'max:' . (now()->year + 1)],
            'color' => ['sometimes', 'nullable', 'string', 'max:50'],
        ];
    }
}
