<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\Admin\CancelRepairOrderRequest;
use App\Http\Requests\Api\V1\Admin\ListRepairOrdersRequest;
use App\Http\Requests\Api\V1\Admin\StoreRepairItemRequest;
use App\Http\Requests\Api\V1\Admin\StoreRepairOrderRequest;
use App\Http\Requests\Api\V1\Admin\UpdateRepairItemRequest;
use App\Http\Requests\Api\V1\Admin\UpdateRepairOrderRequest;
use App\Http\Resources\Api\V1\RepairItemResource;
use App\Http\Resources\Api\V1\RepairOrderResource;
use App\Services\RepairOrders\RepairOrderService;
use App\Services\RepairOrders\RepairProposalService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;

class RepairOrderController extends Controller
{
    public function __construct(
        private readonly RepairOrderService $repairOrders,
        private readonly RepairProposalService $proposals,
    ) {
    }

    public function index(ListRepairOrdersRequest $request): JsonResponse
    {
        $paginator = $this->repairOrders->paginateAdmin($request->validated());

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

    public function store(StoreRepairOrderRequest $request): JsonResponse
    {
        $repairOrder = $this->repairOrders->create($request->validated(), (int) $request->user()->id);

        return ApiResponse::success(
            'Repair Order created successfully.',
            (new RepairOrderResource($repairOrder))->resolve(),
            201,
        );
    }

    public function show(int $id): JsonResponse
    {
        $repairOrder = $this->repairOrders->findForAdmin($id);

        return ApiResponse::success(
            'Repair Order retrieved successfully.',
            (new RepairOrderResource($repairOrder))->resolve(),
        );
    }

    public function update(UpdateRepairOrderRequest $request, int $id): JsonResponse
    {
        $repairOrder = $this->repairOrders->updateDraft($id, $request->validated());

        return ApiResponse::success(
            'Repair Order updated successfully.',
            (new RepairOrderResource($repairOrder))->resolve(),
        );
    }

    public function submitProposal(int $id): JsonResponse
    {
        $repairOrder = $this->proposals->submit($id, (int) request()->user()->id);

        return ApiResponse::success(
            'Service proposal submitted successfully.',
            [
                'id' => $repairOrder->id,
                'code' => $repairOrder->code,
                'status' => $repairOrder->status->value,
                'proposal_submitted_at' => $repairOrder->proposal_submitted_at?->toISOString(),
            ],
        );
    }

    public function cancel(CancelRepairOrderRequest $request, int $id): JsonResponse
    {
        $repairOrder = $this->repairOrders->cancelDraftOrApproved(
            $id,
            (int) $request->user()->id,
            $request->validated()['reason'],
        );

        return ApiResponse::success(
            'Repair Order cancelled successfully.',
            (new RepairOrderResource($repairOrder))->resolve(),
        );
    }

    public function items(int $id): JsonResponse
    {
        $repairOrder = $this->repairOrders->findForAdmin($id);
        $items = $repairOrder->repairItems;

        return ApiResponse::success(
            'Repair Items retrieved successfully.',
            RepairItemResource::collection($items)->resolve(),
        );
    }

    public function storeItem(StoreRepairItemRequest $request, int $id): JsonResponse
    {
        $item = $this->repairOrders->addItem($id, $request->validated());

        return ApiResponse::success(
            'Repair Item created successfully.',
            (new RepairItemResource($item))->resolve(),
            201,
        );
    }

    public function updateItem(UpdateRepairItemRequest $request, int $id, int $itemId): JsonResponse
    {
        $item = $this->repairOrders->updateItem($id, $itemId, $request->validated());

        return ApiResponse::success(
            'Repair Item updated successfully.',
            (new RepairItemResource($item))->resolve(),
        );
    }

    public function destroyItem(int $id, int $itemId): JsonResponse
    {
        $this->repairOrders->deleteItem($id, $itemId);

        return ApiResponse::success('Repair Item deleted successfully.', null);
    }
}
