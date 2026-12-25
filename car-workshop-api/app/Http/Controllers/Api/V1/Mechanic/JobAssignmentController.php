<?php

namespace App\Http\Controllers\Api\V1\Mechanic;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\Mechanic\CompleteJobAssignmentRequest;
use App\Http\Resources\Api\V1\JobAssignmentResource;
use App\Services\Jobs\JobExecutionService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class JobAssignmentController extends Controller
{
    public function __construct(private readonly JobExecutionService $service) {}

    public function show(Request $request, int $id): JsonResponse
    {
        $assignment = $this->service->findAssignmentForMechanic($id, (int) $request->user()->id);
        return ApiResponse::success('Job assignment retrieved successfully.', (new JobAssignmentResource($assignment))->resolve());
    }

    public function start(Request $request, int $id): JsonResponse
    {
        $assignment = $this->service->startAssignment($id, (int) $request->user()->id);
        return ApiResponse::success('Job assignment started successfully.', (new JobAssignmentResource($assignment))->resolve());
    }

    public function complete(CompleteJobAssignmentRequest $request, int $id): JsonResponse
    {
        $assignment = $this->service->completeAssignment($id, (int) $request->user()->id, $request->validated('notes'));
        return ApiResponse::success('Job assignment completed successfully.', (new JobAssignmentResource($assignment))->resolve());
    }
}
