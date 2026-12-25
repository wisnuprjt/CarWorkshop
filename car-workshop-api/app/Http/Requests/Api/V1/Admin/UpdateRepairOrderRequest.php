<?php

namespace App\Http\Requests\Api\V1\Admin;

use Illuminate\Foundation\Http\FormRequest;

class UpdateRepairOrderRequest extends FormRequest
{
    public function authorize(): bool { return true; }

    public function rules(): array
    {
        return [
            'diagnosis' => ['sometimes', 'nullable', 'string', 'max:10000'],
            'received_at' => ['sometimes', 'date'],
        ];
    }
}
