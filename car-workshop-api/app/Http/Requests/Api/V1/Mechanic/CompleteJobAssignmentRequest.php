<?php

namespace App\Http\Requests\Api\V1\Mechanic;

use Illuminate\Foundation\Http\FormRequest;

class CompleteJobAssignmentRequest extends FormRequest
{
    public function authorize(): bool { return true; }

    public function rules(): array
    {
        return ['notes' => ['nullable', 'string', 'max:2000']];
    }
}
