<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\Api\V1\InvoiceResource;
use App\Models\Invoice;
use App\Services\Invoices\InvoiceQueryService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class InvoiceController extends Controller
{
    public function __construct(private readonly InvoiceQueryService $service) {}

    public function index(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', Invoice::class);
        $filters = $request->validate([
            'page' => ['sometimes', 'integer', 'min:1'],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
            'status' => ['sometimes', 'in:issued'],
            'owner_id' => ['sometimes', 'integer', 'min:1'],
        ]);
        $paginator = $this->service->paginateForAdmin($filters);
        return ApiResponse::success('Invoices retrieved successfully.', InvoiceResource::collection($paginator->items())->resolve(), 200, [
            'current_page' => $paginator->currentPage(), 'per_page' => $paginator->perPage(),
            'total' => $paginator->total(), 'last_page' => $paginator->lastPage(),
        ]);
    }

    public function show(int $id): JsonResponse
    {
        $invoice = $this->service->findForAdmin($id);
        Gate::authorize('view', $invoice);
        return ApiResponse::success('Invoice retrieved successfully.', (new InvoiceResource($invoice))->resolve());
    }
}
