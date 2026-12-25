<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\Admin\ListServicesRequest;
use App\Http\Requests\Api\V1\Admin\StoreServiceRequest;
use App\Http\Requests\Api\V1\Admin\UpdateServiceRequest;
use App\Http\Resources\Api\V1\ServiceResource;
use App\Services\MasterData\WorkshopServiceService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;

class ServiceController extends Controller
{
    public function __construct(private readonly WorkshopServiceService $service)
    {
    }

    public function index(ListServicesRequest $request): JsonResponse
    {
        $paginator = $this->service->paginate($request->validated());

        return ApiResponse::success('Services retrieved successfully.',
            ServiceResource::collection($paginator->items())->resolve(), 200, [
                'current_page' => $paginator->currentPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
                'last_page' => $paginator->lastPage(),
            ]);
    }

    public function store(StoreServiceRequest $request): JsonResponse
    {
        $service = $this->service->create($request->validated());

        return ApiResponse::success('Service created successfully.', (new ServiceResource($service))->resolve(), 201);
    }

    public function show(int $id): JsonResponse
    {
        return ApiResponse::success('Service retrieved successfully.', (new ServiceResource($this->service->find($id)))->resolve());
    }

    public function update(UpdateServiceRequest $request, int $id): JsonResponse
    {
        $service = $this->service->update($id, $request->validated());

        return ApiResponse::success('Service updated successfully.', (new ServiceResource($service))->resolve());
    }

    public function destroy(int $id): JsonResponse
    {
        $this->service->delete($id);

        return response()->json(null, 204);
    }

    public function activate(int $id): JsonResponse
    {
        $service = $this->service->activate($id);

        return ApiResponse::success('Service activated successfully.', (new ServiceResource($service))->resolve());
    }

    public function deactivate(int $id): JsonResponse
    {
        $service = $this->service->deactivate($id);

        return ApiResponse::success('Service deactivated successfully.', (new ServiceResource($service))->resolve());
    }
}
