<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\Admin\ListManagedUsersRequest;
use App\Http\Requests\Api\V1\Admin\StoreCarOwnerRequest;
use App\Http\Requests\Api\V1\Admin\UpdateCarOwnerRequest;
use App\Http\Resources\Api\V1\CarOwnerResource;
use App\Services\MasterData\CarOwnerService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;

class CarOwnerController extends Controller
{
    public function __construct(private readonly CarOwnerService $service)
    {
    }

    public function index(ListManagedUsersRequest $request): JsonResponse
    {
        $paginator = $this->service->paginate($request->validated());

        return ApiResponse::success('Car Owners retrieved successfully.',
            CarOwnerResource::collection($paginator->items())->resolve(), 200, [
                'current_page' => $paginator->currentPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
                'last_page' => $paginator->lastPage(),
            ]);
    }

    public function store(StoreCarOwnerRequest $request): JsonResponse
    {
        $user = $this->service->create($request->validated());

        return ApiResponse::success('Car Owner created successfully.', (new CarOwnerResource($user))->resolve(), 201);
    }

    public function show(int $id): JsonResponse
    {
        return ApiResponse::success('Car Owner retrieved successfully.', (new CarOwnerResource($this->service->find($id)))->resolve());
    }

    public function update(UpdateCarOwnerRequest $request, int $id): JsonResponse
    {
        $user = $this->service->update($id, $request->validated());

        return ApiResponse::success('Car Owner updated successfully.', (new CarOwnerResource($user))->resolve());
    }

    public function activate(int $id): JsonResponse
    {
        $user = $this->service->activate($id);

        return ApiResponse::success('Car Owner activated successfully.', (new CarOwnerResource($user))->resolve());
    }

    public function deactivate(int $id): JsonResponse
    {
        $user = $this->service->deactivate($id);

        return ApiResponse::success('Car Owner deactivated successfully.', (new CarOwnerResource($user))->resolve());
    }
}
