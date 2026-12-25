<?php

namespace App\Http\Controllers\Api\V1\Mechanic;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\Mechanic\ListMechanicJobsRequest;
use App\Http\Resources\Api\V1\JobResource;
use App\Services\Jobs\JobExecutionService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class JobController extends Controller
{
    public function __construct(private readonly JobExecutionService $service) {}

    public function index(ListMechanicJobsRequest $request): JsonResponse
    {
        $paginator = $this->service->paginateForMechanic((int) $request->user()->id, $request->validated());
        return ApiResponse::success('Assigned Jobs retrieved successfully.', JobResource::collection($paginator->items())->resolve(), 200, [
            'current_page' => $paginator->currentPage(), 'per_page' => $paginator->perPage(),
            'total' => $paginator->total(), 'last_page' => $paginator->lastPage(),
        ]);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $job = $this->service->findJobForMechanic($id, (int) $request->user()->id);
        return ApiResponse::success('Job retrieved successfully.', (new JobResource($job))->resolve());
    }
}
