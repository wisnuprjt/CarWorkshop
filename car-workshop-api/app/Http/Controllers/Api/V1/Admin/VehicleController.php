<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\Admin\ListVehiclesRequest;
use App\Http\Requests\Api\V1\Admin\StoreVehicleRequest;
use App\Http\Requests\Api\V1\Admin\UpdateVehicleRequest;
use App\Http\Resources\Api\V1\VehicleResource;
use App\Services\MasterData\VehicleService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;

class VehicleController extends Controller
{
    public function __construct(private readonly VehicleService $service)
    {
    }

    public function index(ListVehiclesRequest $request): JsonResponse
    {
        $paginator = $this->service->paginate($request->validated());

        return ApiResponse::success('Vehicles retrieved successfully.',
            VehicleResource::collection($paginator->items())->resolve(), 200, [
                'current_page' => $paginator->currentPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
                'last_page' => $paginator->lastPage(),
            ]);
    }

    public function store(StoreVehicleRequest $request): JsonResponse
    {
        $vehicle = $this->service->create($request->validated());

        return ApiResponse::success('Vehicle created successfully.', (new VehicleResource($vehicle))->resolve(), 201);
    }

    public function show(int $id): JsonResponse
    {
        return ApiResponse::success('Vehicle retrieved successfully.', (new VehicleResource($this->service->find($id)))->resolve());
    }

    public function update(UpdateVehicleRequest $request, int $id): JsonResponse
    {
        $vehicle = $this->service->update($id, $request->validated());

        return ApiResponse::success('Vehicle updated successfully.', (new VehicleResource($vehicle))->resolve());
    }
}
