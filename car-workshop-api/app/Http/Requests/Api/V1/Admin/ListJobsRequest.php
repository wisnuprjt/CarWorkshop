<?php

namespace App\Http\Requests\Api\V1\Admin;

use App\Enums\JobStatus;
use App\Enums\JobType;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ListJobsRequest extends FormRequest
{
    public function authorize(): bool { return true; }

    public function rules(): array
    {
        return [
            'page' => ['sometimes', 'integer', 'min:1'],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
            'status' => ['sometimes', 'nullable', Rule::enum(JobStatus::class)],
            'job_type' => ['sometimes', 'nullable', Rule::enum(JobType::class)],
            'repair_order_id' => ['sometimes', 'nullable', 'integer', 'exists:repair_orders,id'],
            'mechanic_id' => ['sometimes', 'nullable', 'integer', 'exists:users,id'],
        ];
    }
}
