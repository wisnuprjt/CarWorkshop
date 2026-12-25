<?php

namespace App\Http\Requests\Api\V1\Admin;

use Illuminate\Foundation\Http\FormRequest;

class StoreReworkJobsRequest extends FormRequest
{
    public function authorize(): bool { return true; }

    public function rules(): array
    {
        return [
            'jobs' => ['required', 'array', 'min:1', 'max:20'],
            'jobs.*.title' => ['required', 'string', 'max:150'],
            'jobs.*.description' => ['nullable', 'string', 'max:10000'],
        ];
    }
}
