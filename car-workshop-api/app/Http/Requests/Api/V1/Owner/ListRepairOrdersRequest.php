<?php

namespace App\Http\Requests\Api\V1\Owner;

use App\Enums\RepairOrderStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ListRepairOrdersRequest extends FormRequest
{
    public function authorize(): bool { return true; }

    public function rules(): array
    {
        return [
            'page' => ['sometimes', 'integer', 'min:1'],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
            'status' => ['sometimes', Rule::in(array_map(fn ($status) => $status->value, RepairOrderStatus::cases()))],
        ];
    }
}
