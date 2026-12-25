<?php

namespace App\Http\Controllers\Api\V1\Owner;

use App\Http\Controllers\Controller;
use App\Http\Resources\Api\V1\OwnerVehicleResource;
use App\Http\Resources\Api\V1\RepairOrderResource;
use App\Models\Vehicle;
use App\Services\Vehicles\OwnerVehicleService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;

class VehicleController extends Controller
{
    public function __construct(private readonly OwnerVehicleService $service) {}

    public function index(): JsonResponse
    {
        Gate::authorize('viewAny', Vehicle::class);
        $rows = $this->service->listForOwner((int) request()->user()->id);
        return ApiResponse::success('Your vehicles retrieved successfully.', OwnerVehicleResource::collection($rows)->resolve());
    }

    public function show(int $id): JsonResponse
    {
        $vehicle = $this->service->findForOwner($id, (int) request()->user()->id);
        Gate::authorize('view', $vehicle);
        return ApiResponse::success('Vehicle retrieved successfully.', (new OwnerVehicleResource($vehicle))->resolve());
    }

    public function repairOrders(int $id): JsonResponse
    {
        $vehicle = $this->service->findForOwner($id, (int) request()->user()->id);
        Gate::authorize('view', $vehicle);
        $rows = $this->service->repairOrdersForOwner($vehicle);
        return ApiResponse::success('Vehicle Repair Orders retrieved successfully.', RepairOrderResource::collection($rows)->resolve());
    }
}
