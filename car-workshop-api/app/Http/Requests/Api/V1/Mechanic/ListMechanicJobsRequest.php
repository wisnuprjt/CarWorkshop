<?php

namespace App\Http\Requests\Api\V1\Mechanic;

use App\Enums\JobStatus;
use App\Enums\JobType;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ListMechanicJobsRequest extends FormRequest
{
    public function authorize(): bool { return true; }

    public function rules(): array
    {
        return [
            'page' => ['sometimes', 'integer', 'min:1'],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
            'status' => ['sometimes', 'nullable', Rule::enum(JobStatus::class)],
            'job_type' => ['sometimes', 'nullable', Rule::enum(JobType::class)],
        ];
    }
}
