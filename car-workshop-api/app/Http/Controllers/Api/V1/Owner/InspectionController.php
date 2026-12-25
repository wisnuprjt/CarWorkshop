<?php

namespace App\Http\Controllers\Api\V1\Owner;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\Owner\StoreInspectionRequest;
use App\Http\Resources\Api\V1\ComplaintResource;
use App\Http\Resources\Api\V1\InspectionResource;
use App\Models\RepairOrder;
use App\Services\Inspections\InspectionNotificationService;
use App\Services\Inspections\InspectionService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;

class InspectionController extends Controller
{
    public function __construct(
        private readonly InspectionService $service,
        private readonly InspectionNotificationService $notifications,
    ) {}

    public function index(int $id): JsonResponse
    {
        $repairOrder = $this->service->findRepairOrderForOwner($id, (int) request()->user()->id);
        Gate::authorize('view', $repairOrder);
        $rows = $this->service->inspectionsForRepairOrder($repairOrder->id);
        return ApiResponse::success('Inspection history retrieved successfully.', InspectionResource::collection($rows)->resolve());
    }

    public function store(StoreInspectionRequest $request, int $id): JsonResponse
    {
        $result = $this->service->recordInspection($id, (int) $request->user()->id, $request->validated());
        $this->notifications->sendAfterInspection($result['inspection'], $result['invoice']);

        return ApiResponse::success(
            'Vehicle inspection recorded successfully.',
            [
                'inspection' => (new InspectionResource($result['inspection']))->resolve(),
                'repair_order' => [
                    'id' => $result['repair_order']->id,
                    'code' => $result['repair_order']->code,
                    'status' => $result['repair_order']->status->value,
                ],
                'invoice' => $result['invoice'] ? (new \App\Http\Resources\Api\V1\InvoiceResource($result['invoice']))->resolve() : null,
            ],
                201,
        );
    }

    public function complaints(int $id): JsonResponse
    {
        $repairOrder = $this->service->findRepairOrderForOwner($id, (int) request()->user()->id);
        Gate::authorize('view', $repairOrder);
        $rows = $this->service->complaintsForRepairOrder($repairOrder->id);
        return ApiResponse::success('Repair Order complaints retrieved successfully.', ComplaintResource::collection($rows)->resolve());
    }
}
