<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\Admin\AssignMechanicRequest;
use App\Http\Requests\Api\V1\Admin\RevokeJobAssignmentRequest;
use App\Http\Resources\Api\V1\JobAssignmentResource;
use App\Services\Jobs\JobManagementService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;

class JobAssignmentController extends Controller
{
    public function __construct(private readonly JobManagementService $service) {}

    public function store(AssignMechanicRequest $request, int $id): JsonResponse
    {
        $assignment = $this->service->assignMechanic($id, (int) $request->validated('mechanic_id'), (int) $request->user()->id);
        return ApiResponse::success('Mechanic assigned successfully.', (new JobAssignmentResource($assignment))->resolve(), 201);
    }

    public function revoke(RevokeJobAssignmentRequest $request, int $id): JsonResponse
    {
        $assignment = $this->service->revokeAssignment($id, (int) $request->user()->id, $request->validated('reason'));
        return ApiResponse::success('Job assignment revoked successfully.', (new JobAssignmentResource($assignment))->resolve());
    }
}
