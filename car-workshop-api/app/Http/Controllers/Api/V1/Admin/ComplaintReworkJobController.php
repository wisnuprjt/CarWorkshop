<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\Admin\StoreReworkJobsRequest;
use App\Http\Resources\Api\V1\JobResource;
use App\Services\Jobs\JobManagementService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;

class ComplaintReworkJobController extends Controller
{
    public function __construct(private readonly JobManagementService $service) {}

    public function index(int $id): JsonResponse
    {
        return ApiResponse::success('Rework Jobs retrieved successfully.', JobResource::collection($this->service->reworkJobsForComplaint($id))->resolve());
    }

    public function store(StoreReworkJobsRequest $request, int $id): JsonResponse
    {
        $jobs = $this->service->createReworkJobs($id, $request->validated('jobs'), (int) $request->user()->id);
        return ApiResponse::success('Rework Jobs created successfully.', JobResource::collection($jobs)->resolve(), 201);
    }
}
