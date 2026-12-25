<?php

namespace App\Http\Controllers\Api\V1\Owner;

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
        ]);
        $paginator = $this->service->paginateForOwner((int) $request->user()->id, $filters);
        return ApiResponse::success('Your invoices retrieved successfully.', InvoiceResource::collection($paginator->items())->resolve(), 200, [
            'current_page' => $paginator->currentPage(), 'per_page' => $paginator->perPage(),
            'total' => $paginator->total(), 'last_page' => $paginator->lastPage(),
        ]);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $invoice = $this->service->findForOwner($id, (int) $request->user()->id);
        Gate::authorize('view', $invoice);
        return ApiResponse::success('Invoice retrieved successfully.', (new InvoiceResource($invoice))->resolve());
    }
}
