<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\Admin\ListManagedUsersRequest;
use App\Http\Requests\Api\V1\Admin\StoreMechanicRequest;
use App\Http\Requests\Api\V1\Admin\UpdateMechanicRequest;
use App\Http\Resources\Api\V1\MechanicResource;
use App\Services\MasterData\MechanicService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;

class MechanicController extends Controller
{
    public function __construct(private readonly MechanicService $service)
    {
    }

    public function index(ListManagedUsersRequest $request): JsonResponse
    {
        $paginator = $this->service->paginate($request->validated());

        return ApiResponse::success('Mechanics retrieved successfully.',
            MechanicResource::collection($paginator->items())->resolve(), 200, [
                'current_page' => $paginator->currentPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
                'last_page' => $paginator->lastPage(),
            ]);
    }

    public function store(StoreMechanicRequest $request): JsonResponse
    {
        $user = $this->service->create($request->validated());

        return ApiResponse::success('Mechanic created successfully.', (new MechanicResource($user))->resolve(), 201);
    }

    public function show(int $id): JsonResponse
    {
        return ApiResponse::success('Mechanic retrieved successfully.', (new MechanicResource($this->service->find($id)))->resolve());
    }

    public function update(UpdateMechanicRequest $request, int $id): JsonResponse
    {
        $user = $this->service->update($id, $request->validated());

        return ApiResponse::success('Mechanic updated successfully.', (new MechanicResource($user))->resolve());
    }

    public function activate(int $id): JsonResponse
    {
        $user = $this->service->activate($id);

        return ApiResponse::success('Mechanic activated successfully.', (new MechanicResource($user))->resolve());
    }

    public function deactivate(int $id): JsonResponse
    {
        $user = $this->service->deactivate($id);

        return ApiResponse::success('Mechanic deactivated successfully.', (new MechanicResource($user))->resolve());
    }
}
