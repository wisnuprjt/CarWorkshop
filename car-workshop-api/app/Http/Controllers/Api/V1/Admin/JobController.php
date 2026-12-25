<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\Admin\ListJobsRequest;
use App\Http\Resources\Api\V1\JobAssignmentResource;
use App\Http\Resources\Api\V1\JobResource;
use App\Services\Jobs\JobManagementService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class JobController extends Controller
{
    public function __construct(private readonly JobManagementService $service) {}

    public function index(ListJobsRequest $request): JsonResponse
    {
        $paginator = $this->service->paginateAdmin($request->validated());
        return ApiResponse::success('Jobs retrieved successfully.', JobResource::collection($paginator->items())->resolve(), 200, [
            'current_page' => $paginator->currentPage(), 'per_page' => $paginator->perPage(),
            'total' => $paginator->total(), 'last_page' => $paginator->lastPage(),
        ]);
    }

    public function show(int $id): JsonResponse
    {
        return ApiResponse::success('Job retrieved successfully.', (new JobResource($this->service->findAdmin($id)))->resolve());
    }

    public function assignments(int $id): JsonResponse
    {
        $rows = $this->service->assignments($id);
        return ApiResponse::success('Job assignments retrieved successfully.', JobAssignmentResource::collection($rows)->resolve());
    }
}
