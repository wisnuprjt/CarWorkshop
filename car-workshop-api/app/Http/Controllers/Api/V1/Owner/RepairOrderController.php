<?php

namespace App\Http\Controllers\Api\V1\Owner;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\Owner\ApproveProposalRequest;
use App\Http\Requests\Api\V1\Owner\ListRepairOrdersRequest;
use App\Http\Requests\Api\V1\Owner\RejectProposalRequest;
use App\Http\Resources\Api\V1\RepairOrderResource;
use App\Services\RepairOrders\RepairOrderService;
use App\Services\RepairOrders\RepairProposalService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;

class RepairOrderController extends Controller
{
    public function __construct(
        private readonly RepairOrderService $repairOrders,
        private readonly RepairProposalService $proposals,
    ) {
    }

    public function index(ListRepairOrdersRequest $request): JsonResponse
    {
        Gate::authorize('viewAny', \App\Models\RepairOrder::class);
        $paginator = $this->repairOrders->paginateForOwner((int) $request->user()->id, $request->validated());

        return ApiResponse::success(
            'Repair Orders retrieved successfully.',
            RepairOrderResource::collection($paginator->items())->resolve(),
            200,
            [
                'current_page' => $paginator->currentPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
                'last_page' => $paginator->lastPage(),
            ],
        );
    }

    public function show(int $id): JsonResponse
    {
        $repairOrder = $this->repairOrders->findForOwner($id, (int) request()->user()->id);
        Gate::authorize('view', $repairOrder);

        return ApiResponse::success(
            'Repair Order retrieved successfully.',
            (new RepairOrderResource($repairOrder))->resolve(),
        );
    }

    public function proposal(int $id): JsonResponse
    {
        $repairOrder = $this->repairOrders->findProposalForOwner($id, (int) request()->user()->id);
        Gate::authorize('view', $repairOrder);

        return ApiResponse::success(
            'Service proposal retrieved successfully.',
            (new RepairOrderResource($repairOrder))->resolve(),
        );
    }

    public function approve(ApproveProposalRequest $request, int $id): JsonResponse
    {
        $repairOrder = $this->repairOrders->findForOwner($id, (int) $request->user()->id);
        Gate::authorize('approve', $repairOrder);

        $repairOrder = $this->proposals->approve($id, (int) $request->user()->id, $request->validated()['notes'] ?? null);

        return ApiResponse::success(
            'Service proposal approved successfully.',
            (new RepairOrderResource($repairOrder))->resolve(),
        );
    }

    public function reject(RejectProposalRequest $request, int $id): JsonResponse
    {
        $repairOrder = $this->repairOrders->findForOwner($id, (int) $request->user()->id);
        Gate::authorize('reject', $repairOrder);

        $repairOrder = $this->proposals->reject($id, (int) $request->user()->id, $request->validated()['reason']);

        return ApiResponse::success(
            'Service proposal rejected successfully.',
            (new RepairOrderResource($repairOrder))->resolve(),
        );
    }
}
